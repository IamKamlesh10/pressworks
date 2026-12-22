import "server-only";
import Stripe from "stripe";
import type { Profile } from "@/server/platform/auth";
import { env } from "@/server/platform/env";
import { HttpError, ok } from "@/server/platform/http";
import { getOrderFor, settlePayment, type FullOrder } from "@/server/services/orders";
import { serviceClient } from "@/server/platform/supabase";

let client: Stripe | null = null;
const stripe = () => (client ??= new Stripe(env.stripeKey!));

/** Returns where to send the customer to pay. Card details never touch this application. */
export async function startPayment(user: Profile, orderId: string): Promise<string> {
  const o = await getOrderFor(user, orderId);
  if (o.user_id !== user.id) throw new HttpError(403, "Only the customer can pay for this order.");
  if (o.payment_status !== "unpaid") return `/account/orders/${o.id}`;
  if (env.stripeKey) return stripeCheckout(o);
  if (env.demoPayments) return `/checkout/test/${o.id}`;
  throw new HttpError(
    503,
    "Online payment is not set up yet. Your order is saved; please contact us to pay.",
  );
}
async function stripeCheckout(o: FullOrder) {
  if (o.checkout_session_id) {
    const old = await stripe()
      .checkout.sessions.retrieve(o.checkout_session_id)
      .catch(() => null);
    if (old?.status === "open" && old.url) return old.url; // one live session per order, so it cannot be paid twice
  }
  const s = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: o.customer_email,
    client_reference_id: o.id,
    metadata: { order_id: o.id, order_number: o.number },
    payment_intent_data: { description: `Pressworks ${o.number}`, metadata: { order_id: o.id } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: o.currency.toLowerCase(),
          unit_amount: o.total_pence,
          product_data: {
            name: o.order_items[0].description,
            description: `${o.order_items[0].quantity} units. Includes VAT and UK delivery.`,
          },
        },
      },
    ],
    success_url: `${env.siteUrl}/api/v1/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.siteUrl}/account/orders/${o.id}`,
  });
  ok(
    await serviceClient()
      .from("orders")
      .update({ checkout_session_id: s.id })
      .eq("id", o.id)
      .select("id"),
  );
  return s.url!;
}
async function settleSession(s: Stripe.Checkout.Session) {
  const id = s.metadata?.order_id;
  if (!id || s.payment_status !== "paid") return id ?? null;
  const o = ok(
    await serviceClient().from("orders").select("total_pence, currency").eq("id", id).single(),
  );
  if (s.amount_total !== o.total_pence || s.currency?.toUpperCase() !== o.currency)
    throw new Error(`Stripe amount does not match order ${id}`);
  await settlePayment(id, "stripe", typeof s.payment_intent === "string" ? s.payment_intent : s.id);
  return id;
}
/** Used when the browser returns from Stripe, in case it gets here before the webhook. */
export async function confirmSession(sessionId: string) {
  if (!env.stripeKey) throw new HttpError(404, "Not found.");
  return settleSession(await stripe().checkout.sessions.retrieve(sessionId));
}
export async function handleWebhook(req: Request) {
  if (!env.stripeKey || !env.stripeWebhookSecret)
    throw new HttpError(503, "Stripe is not configured.");
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      await req.text(),
      req.headers.get("stripe-signature") ?? "",
      env.stripeWebhookSecret,
    );
  } catch {
    throw new HttpError(400, "Invalid signature.");
  }
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  )
    await settleSession(event.data.object);
}
export async function payTest(user: Profile, orderId: string) {
  if (!env.demoPayments) throw new HttpError(404, "Not found.");
  const o = await getOrderFor(user, orderId);
  if (o.user_id !== user.id) throw new HttpError(403, "Only the customer can pay for this order.");
  await settlePayment(o.id, "test", "Test checkout, no money taken");
}

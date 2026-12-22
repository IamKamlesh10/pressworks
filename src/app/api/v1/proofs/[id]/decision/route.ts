import { after } from "next/server";
import { z } from "zod";
import { requireUser } from "@/server/platform/auth";
import { notify } from "@/server/services/email";
import { HttpError, ok, route } from "@/server/platform/http";
import { approveProof, generateFiles, getOrder, requestChanges } from "@/server/services/orders";
import { serviceClient } from "@/server/platform/supabase";

export const maxDuration = 300;
/** Only the customer who owns the order can approve: staff approving for them would defeat the gate. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(),
    b = z
      .object({ approve: z.boolean(), note: z.string().trim().max(1000).default("") })
      .parse(await req.json());
  const { order_id } = ok(
      await serviceClient().from("proofs").select("order_id").eq("id", id).single(),
    ),
    o = await getOrder(order_id);
  if (o.user_id !== user.id)
    throw user.role === "admin"
      ? new HttpError(403, "Only the customer can approve a proof or request changes.")
      : new HttpError(404, "Not found.");
  if (!b.approve) {
    if (!b.note) throw new HttpError(400, "Tell us what to change.");
    await requestChanges(id, user, b.note);
    after(() =>
      notify({
        orderId: o.id,
        to: o.customer_email,
        subject: `We have your changes for ${o.number}`,
        lines: [
          `Hello ${o.customer_name},`,
          `You asked for: ${b.note}`,
          "We will send a new proof, or you can edit the artwork yourself from your order page.",
        ],
        link: { label: "View your order", path: `/account/orders/${o.id}` },
      }),
    );
    return { stage: "artwork" };
  }
  await approveProof(id, user, b.note || null);
  after(async () => {
    await notify({
      orderId: o.id,
      to: o.customer_email,
      subject: `Proof approved for ${o.number}`,
      lines: [
        `Thank you, ${o.customer_name}.`,
        "Your approval is recorded and the job is now in production.",
      ],
      link: { label: "Track your order", path: `/account/orders/${o.id}` },
    });
    await generateFiles(o.id).catch(() => {}); // recorded on the order; staff can run it again
  });
  return { stage: "production" };
});

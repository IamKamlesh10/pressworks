import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { checkoutSchema, createOrder } from "@/server/orders";
import { startPayment } from "@/server/payments";
import { userClient } from "@/server/supabase";

export const maxDuration = 60;
export const GET = route(async () => { const u = await requireUser(); return ok(await (await userClient()).from("orders").select("*, order_items(description, quantity)").eq("user_id", u.id).order("created_at", { ascending: false })); });
export const POST = route(async (req) => {
  const user = await requireUser(), order = await createOrder(user, checkoutSchema.parse(await req.json()));
  return { id: order.id, number: order.number, payUrl: await startPayment(user, order.id) };
});

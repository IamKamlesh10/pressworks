import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { reorder } from "@/server/orders";
import { startPayment } from "@/server/payments";
export const maxDuration = 60;
export const POST = route<{ id: string }>(async (_r, { id }) => {
  const user = await requireUser(), order = await reorder(user, id);
  return { id: order.id, number: order.number, payUrl: await startPayment(user, order.id) };
});

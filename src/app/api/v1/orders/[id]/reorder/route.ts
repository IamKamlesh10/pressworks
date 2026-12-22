import { requireUser } from "@/server/platform/auth";
import { route } from "@/server/platform/http";
import { reorder } from "@/server/services/orders";
import { startPayment } from "@/server/services/payments";
export const maxDuration = 60;
export const POST = route<{ id: string }>(async (_r, { id }) => {
  const user = await requireUser(),
    order = await reorder(user, id);
  return { id: order.id, number: order.number, payUrl: await startPayment(user, order.id) };
});

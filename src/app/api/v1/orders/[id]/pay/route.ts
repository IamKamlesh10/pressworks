import { requireUser } from "@/server/platform/auth";
import { route } from "@/server/platform/http";
import { payTest, startPayment } from "@/server/services/payments";
export const maxDuration = 300;
export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser();
  if (new URL(req.url).searchParams.get("test") !== "1")
    return { url: await startPayment(user, id) };
  await payTest(user, id);
  return { url: `/account/orders/${id}` };
});

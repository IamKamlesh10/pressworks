import { z } from "zod";
import { designSchema } from "@/core/types";
import { requireUser } from "@/server/platform/auth";
import { route } from "@/server/platform/http";
import { getOrderFor, submitProof } from "@/server/services/orders";
export const maxDuration = 60;
/** Submits a revised design as the next proof version. Open to the customer and to staff. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(),
    o = await getOrderFor(user, id);
  const b = z
    .object({
      design: designSchema.optional(),
      note: z.string().trim().max(1000).nullable().default(null),
    })
    .parse(await req.json());
  return {
    id: await submitProof(
      o.id,
      b.design ?? o.order_items[0].design,
      user,
      b.note || null,
      user.id === o.user_id,
    ),
  };
});

import { readObject } from "@/server/services/assets";
import { requireUser } from "@/server/platform/auth";
import { ok, route } from "@/server/platform/http";
import { getOrderFor, type Proof } from "@/server/services/orders";
import { serviceClient } from "@/server/platform/supabase";
export const GET = route<{ id: string }>(async (_r, { id }) => {
  const user = await requireUser(),
    p = ok(await serviceClient().from("proofs").select("*").eq("id", id).single()) as Proof;
  await getOrderFor(user, p.order_id);
  return new Response(Buffer.from(await readObject("proofs", p.preview_path)), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600, immutable" },
  });
});

import { readObject } from "@/server/assets";
import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { getOrderFor, type Proof } from "@/server/orders";
import { serviceClient } from "@/server/supabase";
export const GET = route<{ id: string }>(async (_r, { id }) => {
  const user = await requireUser(), p = ok(await serviceClient().from("proofs").select("*").eq("id", id).single()) as Proof;
  await getOrderFor(user, p.order_id);
  return new Response(Buffer.from(await readObject("proofs", p.preview_path)), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600, immutable" } });
});

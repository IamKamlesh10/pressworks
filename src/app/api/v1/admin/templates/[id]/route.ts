import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { ok, route } from "@/server/http";
import { serviceClient } from "@/server/supabase";
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  await requireAdmin();
  ok(await serviceClient().from("templates").update(z.object({ active: z.boolean(), in_gallery: z.boolean() }).partial().parse(await req.json())).eq("id", id).select("id").single());
  revalidateTag("catalogue", { expire: 0 });
});

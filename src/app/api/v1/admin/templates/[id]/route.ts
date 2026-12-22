import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/server/platform/auth";
import { ok, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  await requireAdmin();
  ok(
    await serviceClient()
      .from("templates")
      .update(
        z
          .object({ active: z.boolean(), in_gallery: z.boolean() })
          .partial()
          .parse(await req.json()),
      )
      .eq("id", id)
      .select("id")
      .single(),
  );
  revalidateTag("catalogue", { expire: 0 });
});

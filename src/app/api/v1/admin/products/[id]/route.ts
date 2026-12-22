import { revalidateTag } from "next/cache";
import { z } from "zod";
import { pricingSchema, printSchema, specSchema } from "@/core/types";
import { requireAdmin } from "@/server/platform/auth";
import { ok, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
const body = z
  .object({
    name: z.string().trim().min(1, "Enter a product name.").max(80),
    summary: z.string().trim().max(300),
    active: z.boolean(),
    spec: specSchema,
    pricing: pricingSchema,
    print: printSchema,
  })
  .partial();
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  await requireAdmin();
  ok(
    await serviceClient()
      .from("products")
      .update(body.parse(await req.json()))
      .eq("id", id)
      .select("id")
      .single(),
  );
  revalidateTag("catalogue", { expire: 0 });
});

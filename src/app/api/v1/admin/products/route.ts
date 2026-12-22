import { revalidateTag } from "next/cache";
import { z } from "zod";
import { pricingSchema, printSchema, specSchema } from "@/core/types";
import { requireAdmin } from "@/server/platform/auth";
import { HttpError, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
const body = z.object({
  divisionId: z.uuid(),
  slug: z
    .string()
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      "Use lower-case letters, numbers and hyphens for the web address.",
    ),
  name: z.string().trim().min(1, "Enter a product name.").max(80),
  summary: z.string().trim().max(300),
  spec: specSchema,
  pricing: pricingSchema,
  print: printSchema,
});
export const POST = route(async (req) => {
  await requireAdmin();
  const { divisionId, ...b } = body.parse(await req.json());
  const { data, error } = await serviceClient()
    .from("products")
    .insert({ ...b, division_id: divisionId, active: false, position: 99 })
    .select("id")
    .single();
  if (error)
    throw error.code === "23505"
      ? new HttpError(409, "Another product already uses that web address.")
      : new Error(error.message);
  revalidateTag("catalogue", { expire: 0 });
  return data;
});

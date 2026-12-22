import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/server/platform/auth";
import { HttpError, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
export const POST = route(async (req) => {
  await requireAdmin();
  const b = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(60),
      slug: z
        .string()
        .regex(
          /^[a-z0-9]+(-[a-z0-9]+)*$/,
          "Use lower-case letters, numbers and hyphens for the web address.",
        ),
      summary: z.string().trim().max(200),
    })
    .parse(await req.json());
  const { error } = await serviceClient()
    .from("divisions")
    .insert({ ...b, position: 99 });
  if (error)
    throw error.code === "23505"
      ? new HttpError(409, "Another division already uses that web address.")
      : new Error(error.message);
  revalidateTag("catalogue", { expire: 0 });
});

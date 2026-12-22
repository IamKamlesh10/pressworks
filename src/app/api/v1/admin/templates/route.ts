import { revalidateTag } from "next/cache";
import { z } from "zod";
import { validateConfig } from "@/core/orders/pricing";
import { placeholders } from "@/core/design/scene";
import { configSchema, designSchema } from "@/core/types";
import { requireAdmin } from "@/server/platform/auth";
import { toProduct } from "@/server/services/catalogue";
import { HttpError, ok, route } from "@/server/platform/http";
import { printableScenes } from "@/server/documents/render";
import { serviceClient } from "@/server/platform/supabase";
/** Publishes a design made in the studio as a template. */
export const POST = route(async (req) => {
  await requireAdmin();
  const b = z
      .object({
        productId: z.uuid(),
        name: z.string().trim().min(1, "Name the template.").max(60),
        group: z.string().trim().min(1).max(40).default("General"),
        config: configSchema,
        design: designSchema,
      })
      .parse(await req.json()),
    db = serviceClient();
  const p = toProduct(ok(await db.from("products").select("*").eq("id", b.productId).single())),
    errors = validateConfig(p.spec, b.config);
  if (errors.length) throw new HttpError(422, errors[0]);
  if (b.design.upload || b.design.elements.some((e) => e.type === "image"))
    throw new HttpError(
      422,
      "Templates can hold text, shapes and colour, but not a customer's images.",
    );
  const keys = placeholders(b.design),
    sample = keys.length
      ? Object.fromEntries(
          keys.map((k) => [
            k,
            /num|no\.?$/.test(k) ? "101" : k.replace(/^./, (c) => c.toUpperCase()),
          ]),
        )
      : null;
  await printableScenes(b.design, b.config, p.print, sample ? [sample] : null);
  ok(
    await db
      .from("templates")
      .insert({
        product_id: p.id,
        name: b.name,
        group_name: b.group,
        config: { widthMm: b.config.widthMm, heightMm: b.config.heightMm, shape: b.config.shape },
        design: b.design,
        sample,
        position: 50,
      })
      .select("id"),
  );
  revalidateTag("catalogue", { expire: 0 });
});

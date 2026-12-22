import { z } from "zod";
import { validateConfig } from "@/core/orders/pricing";
import { buildScene } from "@/core/design/scene";
import { scoreDesign } from "@/core/design/score";
import { configSchema, designSchema } from "@/core/types";
import { loadAssets } from "@/server/services/assets";
import { requireUser } from "@/server/platform/auth";
import { toProduct } from "@/server/services/catalogue";
import { HttpError, ok, route } from "@/server/platform/http";
import { serverFonts } from "@/server/documents/render";
import { serviceClient, userClient } from "@/server/platform/supabase";

export const GET = route(async () => {
  const u = await requireUser();
  return ok(
    await (
      await userClient()
    )
      .from("designs")
      .select("*")
      .eq("user_id", u.id)
      .order("updated_at", { ascending: false }),
  );
});
/** Saves a draft. Unlike checkout this accepts unfinished work; the score says what is left to fix. */
export const POST = route(async (req) => {
  const user = await requireUser(),
    db = serviceClient();
  const b = z
    .object({
      id: z.uuid().optional(),
      productId: z.uuid(),
      name: z.string().trim().min(1, "Name your design.").max(80),
      config: configSchema,
      design: designSchema,
    })
    .parse(await req.json());
  const p = toProduct(ok(await db.from("products").select("*").eq("id", b.productId).single())),
    errors = validateConfig(p.spec, b.config);
  if (errors.length) throw new HttpError(422, errors[0], errors);
  const ids = b.design.upload
      ? [b.design.upload.assetId]
      : b.design.elements.flatMap((e) => (e.type === "image" ? [e.assetId] : [])),
    assets = await loadAssets(ids, user.id);
  const px = Object.fromEntries(
    [...assets].map(([k, a]) => [
      k,
      a.width_px ? { width: a.width_px, height: a.height_px! } : undefined,
    ]),
  );
  const { value } = scoreDesign(
    b.design,
    buildScene(await serverFonts(), b.design, b.config, p),
    p.print.dpi,
    px,
  );
  const row = {
    user_id: user.id,
    product_id: p.id,
    name: b.name,
    config: b.config,
    design: b.design,
    score: value,
  };
  // Approved artwork is a record of what was printed: editing it saves a new copy instead.
  const updated = b.id
    ? ok(
        await db
          .from("designs")
          .update(row)
          .eq("id", b.id)
          .eq("user_id", user.id)
          .eq("approved", false)
          .select("id"),
      )
    : [];
  const [saved] = updated.length ? updated : ok(await db.from("designs").insert(row).select("id"));
  return { id: saved.id, score: value };
});

import { z } from "zod";
import { validateConfig } from "@/core/orders/pricing";
import { substrateOf } from "@/core/design/scene";
import { configSchema, designSchema } from "@/core/types";
import { requireUser } from "@/server/platform/auth";
import { getProduct } from "@/server/services/catalogue";
import { HttpError, route } from "@/server/platform/http";
import { loadArtwork, printableScenes, proofPng } from "@/server/documents/render";
/** What the proof of an uploaded file will look like, before ordering. */
export const POST = route(async (req) => {
  const user = await requireUser(),
    b = z
      .object({ product: z.string(), config: configSchema, design: designSchema })
      .parse(await req.json());
  const { product: p } = await getProduct(b.product),
    errors = validateConfig(p.spec, b.config);
  if (errors.length) throw new HttpError(422, errors[0]);
  const [scene] = await printableScenes(b.design, b.config, p.print, null),
    art = await loadArtwork(b.design, b.config, p.print, user.id, 150);
  return {
    image: `data:image/png;base64,${proofPng(scene, art, b.config, p.print, substrateOf(p, b.config.material)).toString("base64")}`,
    notes: art.notes,
  };
});

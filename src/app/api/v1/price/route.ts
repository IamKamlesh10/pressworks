import { z } from "zod";
import { priceFor, validateConfig } from "@/core/orders/pricing";
import { configSchema } from "@/core/types";
import { getProduct } from "@/server/services/catalogue";
import { HttpError, route } from "@/server/platform/http";

/** The same engine the browser runs, for clients that cannot (a mobile app, an integration). */
export const POST = route(async (req) => {
  const { product: slug, config } = z
    .object({ product: z.string(), config: configSchema })
    .parse(await req.json());
  const { product } = await getProduct(slug),
    errors = validateConfig(product.spec, config);
  if (errors.length) throw new HttpError(422, errors[0], errors);
  return priceFor(product.spec, product.pricing, config);
});

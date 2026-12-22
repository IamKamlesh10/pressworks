import { z } from "zod";
import { MAX_ROWS, parseCsv } from "@/core/csv";
import { buildScene, placeholders } from "@/core/scene";
import { configSchema, designSchema } from "@/core/types";
import { getProduct } from "@/server/catalogue";
import { route } from "@/server/http";
import { serverFonts } from "@/server/render";

/** Checks a data file against a design, row by row, without creating anything. */
export const POST = route(async (req) => {
  const { product: slug, config, design, csv } = z.object({ product: z.string(), config: configSchema, design: designSchema, csv: z.string().max(1_000_000, "The data file is too large.") }).parse(await req.json());
  const { product } = await getProduct(slug), keys = placeholders(design), r = parseCsv(csv, keys);
  if (!product.spec.variableData) r.errors.unshift("This product does not take a data file.");
  else if (!keys.length) r.errors.unshift("Add at least one data field, such as {{number}}, to the design first.");
  if (!r.errors.length) {
    const fonts = await serverFonts();
    r.rows.slice(0, MAX_ROWS).forEach((row, i) => { for (const p of buildScene(fonts, design, config, product, row).issues) if (r.errors.length < 20) r.errors.push(`Line ${i + 2}: ${p.message}`); });
  }
  return r;
});

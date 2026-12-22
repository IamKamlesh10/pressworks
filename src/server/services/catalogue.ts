import "server-only";
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import {
  configSchema,
  designSchema,
  pricingSchema,
  printSchema,
  specSchema,
  type Config,
  type Design,
  type Product,
  type Row,
} from "@/core/types";
import { env } from "@/server/platform/env";
import { HttpError, ok } from "@/server/platform/http";

export interface Division {
  id: string;
  slug: string;
  name: string;
  summary: string;
  position: number;
  active: boolean;
}
export interface Template {
  id: string;
  productId: string;
  name: string;
  group: string;
  config: Pick<Config, "widthMm" | "heightMm" | "shape">;
  design: Design;
  sample: Row | null;
  inGallery: boolean;
  caption: string;
  active: boolean;
}
export interface Catalogue {
  divisions: Division[];
  products: Product[];
  templates: Template[];
}

const size = configSchema.pick({ widthMm: true, heightMm: true, shape: true });
/* eslint-disable @typescript-eslint/no-explicit-any -- rows are validated by the schemas below */
export const toProduct = (r: any): Product => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  summary: r.summary,
  divisionId: r.division_id,
  active: r.active,
  spec: specSchema.parse(r.spec),
  pricing: pricingSchema.parse(r.pricing),
  print: printSchema.parse(r.print),
});
export const toTemplate = (r: any): Template => ({
  id: r.id,
  productId: r.product_id,
  name: r.name,
  group: r.group_name,
  config: size.parse(r.config),
  design: designSchema.parse(r.design),
  sample: r.sample,
  inGallery: r.in_gallery,
  caption: r.caption,
  active: r.active,
});

/** Public catalogue as an anonymous visitor sees it. Cached; cleared when an administrator edits a product. */
export const getCatalogue = unstable_cache(
  async (): Promise<Catalogue> => {
    const db = createClient(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } });
    const [d, p, t] = await Promise.all(
      ["divisions", "products", "templates"].map((x) =>
        db.from(x).select("*").eq("active", true).order("position"),
      ),
    );
    const divisions = ok(d) as Division[];
    const products = ok(p)
      .map(toProduct)
      .filter((x) => divisions.some((v) => v.id === x.divisionId));
    return {
      divisions,
      products,
      templates: ok(t)
        .map(toTemplate)
        .filter((x) => products.some((v) => v.id === x.productId)),
    };
  },
  ["catalogue"],
  { tags: ["catalogue"], revalidate: 300 },
);

export async function getProduct(slug: string) {
  const c = await getCatalogue();
  const product = c.products.find((p) => p.slug === slug);
  if (!product) throw new HttpError(404, "That product is not available.");
  return {
    product,
    division: c.divisions.find((d) => d.id === product.divisionId)!,
    templates: c.templates.filter((t) => t.productId === product.id),
  };
}

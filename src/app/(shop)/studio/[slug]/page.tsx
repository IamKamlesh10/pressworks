import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Studio } from "@/components/studio/studio";
import { defaultConfig, validateConfig } from "@/core/orders/pricing";
import { areaOf, resizeDesign } from "@/core/design/scene";
import type { PixelSizes } from "@/core/design/score";
import { designSchema, SHAPES, type Config, type Design, type Row, type Shape } from "@/core/types";
import { currentUser } from "@/server/platform/auth";
import { getCatalogue } from "@/server/services/catalogue";
import { userClient } from "@/server/platform/supabase";

export const metadata: Metadata = { title: "Design studio" };
type P = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
export default async function StudioPage({ params, searchParams }: P) {
  const { slug } = await params,
    q = await searchParams,
    c = await getCatalogue(),
    user = await currentUser(),
    p = c.products.find((x) => x.slug === slug);
  if (!p) notFound();
  const templates = c.templates.filter((t) => t.productId === p.id),
    chosen = templates.find((t) => t.id === q.template);
  const base = defaultConfig(p.spec);
  const wanted: Config = {
    ...base,
    widthMm: Number(q.w) || chosen?.config.widthMm || base.widthMm,
    heightMm: Number(q.h) || chosen?.config.heightMm || base.heightMm,
    shape: SHAPES.includes(q.shape as Shape)
      ? (q.shape as Shape)
      : (chosen?.config.shape ?? base.shape),
    material: q.material ?? base.material,
    finish: q.finish ?? base.finish,
    quantity: Number(q.qty) || base.quantity,
  };
  let config = validateConfig(p.spec, wanted).length ? base : wanted,
    design: Design | null = null,
    sample: Row | null = null,
    saved: { id: string; name: string } | undefined,
    pixels: PixelSizes = {};
  if (q.design && user) {
    const db = await userClient(),
      { data: d } = await db
        .from("designs")
        .select("*")
        .eq("id", q.design)
        .eq("user_id", user.id)
        .eq("product_id", p.id)
        .maybeSingle();
    if (!d) notFound();
    design = designSchema.parse(d.design);
    const cfg = { ...d.config, variableData: false };
    config = validateConfig(p.spec, cfg).length ? base : cfg;
    if (config === base)
      design = resizeDesign(
        design,
        { w: d.config.widthMm, h: d.config.heightMm },
        areaOf(base, p.print),
      );
    saved = d.approved ? undefined : { id: d.id, name: d.name };
    const { data: assets } = await db
      .from("assets")
      .select("id, width_px, height_px")
      .in(
        "id",
        design.elements.flatMap((e) => (e.type === "image" ? [e.assetId] : [])),
      );
    pixels = Object.fromEntries(
      (assets ?? [])
        .filter((a) => a.width_px)
        .map((a) => [a.id, { width: a.width_px, height: a.height_px }]),
    );
  } else if (chosen || (!q.resume && q.mode !== "upload" && templates[0])) {
    // Opening on a finished template shows what is possible; everything in it can be edited or removed.
    const t = chosen ?? templates[0];
    design = resizeDesign(
      t.design,
      { w: t.config.widthMm, h: t.config.heightMm },
      areaOf(config, p.print),
    );
    sample = t.sample;
  }
  return (
    <Studio
      key={`${p.slug}${q.template ?? ""}${q.design ?? ""}`}
      product={p}
      templates={templates}
      signedIn={!!user}
      isAdmin={user?.role === "admin"}
      initialConfig={config}
      initialDesign={design}
      initialSample={sample ?? templates.find((t) => t.sample)?.sample ?? null}
      saved={saved}
      pixels={pixels}
      resume={!!q.resume}
      startUpload={q.mode === "upload"}
    />
  );
}

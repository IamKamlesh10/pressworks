/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/actions";
import { ProductEditor } from "@/components/admin/product-editor";
import { pricingSchema, printSchema, specSchema, type Product } from "@/core/types";
import { toProduct, toTemplate } from "@/server/services/catalogue";
import { ok } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";
const blank = (): Product => ({
  id: "",
  slug: "",
  name: "",
  summary: "",
  divisionId: "",
  active: false,
  spec: specSchema.parse({
    longMm: { min: 50, max: 300 },
    shortMm: { min: 50, max: 300 },
    presets: [{ label: "Standard", w: 100, h: 100 }],
    shapes: ["rect"],
    materials: [{ id: "standard", label: "Standard" }],
    finishes: [{ id: "none", label: "None" }],
    quantity: { min: 1, max: 1000, default: 10 },
  }),
  pricing: pricingSchema.parse({
    setupPence: 500,
    basePence: 50,
    areaPencePerCm2: 0.5,
    tiers: [{ min: 100, percent: 10 }],
  }),
  print: printSchema.parse({ bleedMm: 3, safeMm: 4, dpi: 300 }),
});
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ division?: string }>;
}) {
  const { id } = await params,
    { division } = await searchParams,
    db = await userClient();
  if (id === "new") {
    if (!division) notFound();
    return (
      <div className="wrap py-8">
        <h1 className="mb-6 text-5xl">New product</h1>
        <ProductEditor product={blank()} divisionId={division} />
      </div>
    );
  }
  const { data } = await db.from("products").select("*, templates(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = toProduct(data),
    templates = ok({ data: data.templates, error: null }).map(toTemplate) as ReturnType<
      typeof toTemplate
    >[];
  return (
    <div className="wrap py-8">
      <p className="mb-2">
        <Link className="link" href="/admin/products">
          Products
        </Link>
      </p>
      <h1 className="mb-6 text-5xl">{p.name}</h1>
      <ProductEditor product={p} />
      <section className="mt-12">
        <h2 className="mb-2 text-3xl">Templates</h2>
        <p className="mb-5 text-muted">
          {p.active ? (
            <>
              To add one,{" "}
              <Link className="link" href={`/studio/${p.slug}`}>
                design it in the studio
              </Link>{" "}
              and choose Publish as template.
            </>
          ) : (
            "Put this product on sale to design templates for it."
          )}
        </p>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {templates.map((t) => (
            <li key={t.id} className="panel p-4">
              <div className="mb-3 grid h-32 place-items-center bg-tint p-4">
                {t.active && p.active ? (
                  <img
                    src={`/api/v1/templates/${t.id}/image`}
                    alt=""
                    className="max-h-24 max-w-full"
                  />
                ) : (
                  <span className="text-sm text-muted">Hidden</span>
                )}
              </div>
              <p className="font-semibold">{t.name}</p>
              <p className="mb-3 text-sm text-muted">{t.group}</p>
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  className="btn btn-sm"
                  method="PATCH"
                  path={`/admin/templates/${t.id}`}
                  body={{ active: !t.active }}
                >
                  {t.active ? "Hide" : "Show"}
                </ActionButton>
                <ActionButton
                  className="btn btn-sm"
                  method="PATCH"
                  path={`/admin/templates/${t.id}`}
                  body={{ in_gallery: !t.inGallery }}
                >
                  {t.inGallery ? "Remove from gallery" : "Add to gallery"}
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TemplateArt } from "@/components/ui/template-art";
import { Calculator } from "@/components/studio/configurator";
import { getCatalogue } from "@/server/services/catalogue";

type P = { params: Promise<{ slug: string }> };
const load = async ({ params }: P) => {
  const { slug } = await params,
    c = await getCatalogue(),
    p = c.products.find((x) => x.slug === slug);
  if (!p) notFound();
  return {
    p,
    d: c.divisions.find((d) => d.id === p.divisionId)!,
    ts: c.templates.filter((t) => t.productId === p.id),
  };
};
export async function generateMetadata(x: P): Promise<Metadata> {
  const { p } = await load(x);
  return { title: p.name, description: p.summary };
}
export default async function ProductPage(props: P) {
  const { p, d, ts } = await load(props);
  const facts = [
    ["Print resolution", `${p.print.dpi} dpi`],
    ["Bleed", p.print.bleedMm ? `${p.print.bleedMm} mm on each edge` : "None needed"],
    ["Keep clear of the edge", `${p.print.safeMm} mm`],
    ["Colour", p.print.palette ? "Single colour" : "Full colour"],
    ["Personalisation", p.spec.variableData ? "CSV, one file per row" : "Same artwork on each"],
    ["Order size", `${p.spec.quantity.min} to ${p.spec.quantity.max.toLocaleString("en-GB")}`],
  ];
  return (
    <div className="wrap py-10">
      <p className="mb-3">
        <Link className="link" href={`/products/${d.slug}`}>
          {d.name}
        </Link>
      </p>
      <h1 className="text-4xl sm:text-4xl">{p.name}</h1>
      <p className="mt-3 mb-8 max-w-xl text-lg text-muted">{p.summary}</p>
      <Calculator products={[p]} samples={ts} />
      {ts.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-8 text-3xl">
            Start from a <em>template</em>
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ts.map((t) => (
              <li key={t.id}>
                <Link href={`/studio/${p.slug}?template=${t.id}`} className="tile block">
                  <div className="grid h-64 place-items-center bg-tint p-9">
                    <TemplateArt t={t} className="max-h-44 w-auto max-w-full" />
                  </div>
                  <p className="mt-3 font-semibold">{t.name}</p>
                  <p className="text-sm text-muted">
                    {t.group}, {t.config.widthMm} × {t.config.heightMm} mm
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-16">
        <h2 className="mb-4 text-3xl">
          Print <em>details</em>
        </h2>
        <dl className="grid sm:grid-cols-2 sm:gap-x-12">
          {facts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-t border-line py-2.5">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

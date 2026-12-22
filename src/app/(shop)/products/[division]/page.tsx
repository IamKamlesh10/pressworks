import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TemplateArt } from "@/components/ui/template-art";
import { defaultConfig, money, priceFor } from "@/core/orders/pricing";
import { getCatalogue } from "@/server/services/catalogue";

type P = { params: Promise<{ division: string }> };
const load = async ({ params }: P) => {
  const { division } = await params,
    c = await getCatalogue(),
    d = c.divisions.find((x) => x.slug === division);
  if (!d) notFound();
  return { c, d };
};
export async function generateMetadata(p: P): Promise<Metadata> {
  const { d } = await load(p);
  return { title: d.name, description: d.summary };
}
export default async function Division(props: P) {
  const { c, d } = await load(props),
    products = c.products.filter((p) => p.divisionId === d.id);
  return (
    <div className="wrap py-12">
      <h1 className="text-4xl sm:text-4xl">{d.name}</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">{d.summary}</p>
      <ul className="mt-10 grid gap-8">
        {products.map((p) => {
          const ts = c.templates.filter((t) => t.productId === p.id),
            cfg = defaultConfig(p.spec),
            x = priceFor(p.spec, p.pricing, cfg);
          return (
            <li
              key={p.id}
              className="panel tile grid items-center gap-6 p-6 md:grid-cols-[1.2fr_1fr] md:p-9"
            >
              <div className="flex min-h-48 items-center justify-center gap-8 rounded-3xl border border-line bg-tint p-8">
                {ts.slice(0, 2).map((t, i) => (
                  <TemplateArt
                    key={t.id}
                    t={t}
                    className={`max-h-44 w-auto min-w-0 ${i ? "hidden max-w-[45%] sm:block" : "max-w-full sm:max-w-[45%]"}`}
                  />
                ))}
              </div>
              <div>
                <h2 className="text-2xl">{p.name}</h2>
                <p className="my-3 text-muted">{p.summary}</p>
                <p>
                  {cfg.quantity} at {cfg.widthMm} × {cfg.heightMm} mm:{" "}
                  <strong>{money(x.total)}</strong> including VAT
                </p>
                <p className="text-sm text-muted">
                  {p.spec.materials.map((m) => m.label).join(", ")}
                </p>
                <Link className="btn btn-primary mt-5" href={`/p/${p.slug}`}>
                  Choose size and price
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {!products.length && (
        <p className="mt-10">
          There is nothing in this range at the moment.{" "}
          <Link className="link" href="/#products">
            See the other ranges
          </Link>
          .
        </p>
      )}
    </div>
  );
}

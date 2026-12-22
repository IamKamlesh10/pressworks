import type { Metadata } from "next";
import Link from "next/link";
import { TemplateArt } from "@/components/ui/template-art";
import { getCatalogue } from "@/server/services/catalogue";
export const metadata: Metadata = {
  title: "Gallery",
  description: "Sample jobs from every workshop, drawn by the engine that makes our print files.",
};
export default async function Gallery({
  searchParams,
}: {
  searchParams: Promise<{ family?: string }>;
}) {
  const { family } = await searchParams,
    c = await getCatalogue(),
    chosen = c.divisions.find((d) => d.slug === family);
  return (
    <div className="wrap py-12">
      <h1 className="text-4xl sm:text-4xl">Gallery</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">
        Sample jobs, drawn by the same engine that makes our print files. Pick one to use it as your
        starting point.
      </p>
      <nav aria-label="Product family" className="mt-8 flex flex-wrap gap-2">
        {[null, ...c.divisions].map((d) => {
          const on = d?.id === chosen?.id;
          return (
            <Link
              key={d?.id ?? "all"}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={`btn btn-sm ${on ? "border-fill bg-fill text-white" : ""}`}
              href={d ? `/gallery?family=${d.slug}` : "/gallery"}
            >
              {d?.name ?? "Everything"}
            </Link>
          );
        })}
      </nav>
      {(chosen ? [chosen] : c.divisions).map((d) => {
        const ts = c.templates.filter(
          (t) => t.inGallery && c.products.find((p) => p.id === t.productId)?.divisionId === d.id,
        );
        return (
          ts.length > 0 && (
            <section key={d.id} className="mt-14">
              <h2 className="mb-6 text-2xl">{d.name}</h2>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {ts.map((t) => {
                  const p = c.products.find((x) => x.id === t.productId)!;
                  return (
                    <li key={t.id}>
                      <Link className="tile block" href={`/studio/${p.slug}?template=${t.id}`}>
                        <div className="grid h-72 place-items-center rounded-2xl border border-line bg-tint p-10">
                          <TemplateArt t={t} className="max-h-52 w-auto max-w-full" />
                        </div>
                        <p className="mt-3 font-semibold">{t.caption || t.name}</p>
                        <p className="text-sm text-muted">
                          {p.name}, {t.config.widthMm} × {t.config.heightMm} mm
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )
        );
      })}
    </div>
  );
}

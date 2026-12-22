import Link from "next/link";
import { Drift } from "@/components/ui/drift";
import { TemplateArt } from "@/components/ui/template-art";
import { Calculator } from "@/components/studio/configurator";
import { getCatalogue } from "@/server/services/catalogue";

export default async function Home() {
  const { divisions, products, templates } = await getCatalogue();
  const inDivision = (id: string) =>
    templates.filter((t) => products.find((p) => p.id === t.productId)?.divisionId === id);
  return (
    <>
      <section className="wrap pt-10 pb-16 sm:pt-16">
        <div className="mb-10 max-w-3xl">
          <h1 className="text-[clamp(2.4rem,6vw,3.75rem)]">
            Set the size. See the price. Send it to <em>print</em>.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Stickers, race numbers, boards, stamps, trophies and laser-cut work. Design it here,
            approve the proof, and we make exactly that.
          </p>
        </div>
        <Calculator
          products={products}
          samples={templates.map(({ id, productId, name, config }) => ({
            id,
            productId,
            name,
            config,
          }))}
        />
      </section>
      <section id="products" className="wrap scroll-mt-4 py-10">
        <h2 className="mb-6 text-3xl sm:text-4xl">
          Six workshops, <em>one roof</em>
        </h2>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d) => {
            const t = inDivision(d.id)[0];
            return (
              <li key={d.id} className="panel overflow-hidden">
                <Link
                  href={`/products/${d.slug}`}
                  className="tile flex h-full flex-col transition-colors hover:bg-raised"
                >
                  <div className="grid h-60 place-items-center p-10">
                    {t && <TemplateArt t={t} className="max-h-40 w-auto max-w-full" />}
                  </div>
                  <div className="p-5 pt-0">
                    <h3 className="mb-1.5 text-xl">{d.name}</h3>
                    <p className="text-muted">{d.summary}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="wrap grid gap-10 py-14 lg:grid-cols-[1fr_1.4fr]">
        <h2 className="text-3xl sm:text-4xl">
          Nothing prints until <em>you say so</em>
        </h2>
        <ol className="grid gap-6 sm:grid-cols-3">
          {[
            [
              "Design",
              "Work inside the print area. The studio stops you placing anything we could not produce.",
            ],
            [
              "Approve",
              "Every revision is saved as v1, v2 and so on, with a record of who approved which.",
            ],
            [
              "Print",
              "Approval releases the print files. Next time, reorder the same job in one click.",
            ],
          ].map(([h, b], i) => (
            <li key={h} className="border-t border-accent pt-4">
              <h3 className="mb-1.5 text-xl">
                <span className="eyebrow mr-2 text-accent">{i + 1}</span>
                {h}
              </h3>
              <p className="text-muted">{b}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="wrap py-10">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-3xl sm:text-4xl">
            From the <em>press</em>
          </h2>
          <Link href="/gallery" className="link font-semibold">
            See the whole gallery
          </Link>
        </div>
        <Drift label="Sample jobs">
          {templates
            .filter((t) => t.inGallery)
            .slice(0, 9)
            .map((t) => (
              <li
                key={t.id}
                className="tile grid h-64 w-72 shrink-0 place-items-center rounded-2xl border border-line bg-tint p-9"
              >
                <TemplateArt t={t} className="max-h-44 w-auto max-w-full" />
              </li>
            ))}
        </Drift>
      </section>
    </>
  );
}

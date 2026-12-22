import Link from "next/link";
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
        <div className="mb-9 grid items-end gap-5 lg:grid-cols-[1.5fr_1fr]">
          <h1 className="text-[clamp(2.6rem,8vw,5.6rem)]">
            Set the size. See the price. Send it to print.
          </h1>
          <p className="max-w-md text-lg text-muted lg:pb-2">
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
        <h2 className="mb-6 text-4xl sm:text-5xl">Six workshops, one roof</h2>
        <ul className="grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d) => {
            const t = inDivision(d.id)[0];
            return (
              <li key={d.id} className="bg-sheet">
                <Link
                  href={`/products/${d.slug}`}
                  className="tile flex h-full flex-col transition-colors hover:bg-white"
                >
                  <div className="grid h-60 place-items-center p-10">
                    {t && <TemplateArt t={t} className="max-h-40 w-auto max-w-full" />}
                  </div>
                  <div className="p-5 pt-0">
                    <h3 className="mb-1.5 text-2xl">{d.name}</h3>
                    <p className="text-muted">{d.summary}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="wrap grid gap-10 py-14 lg:grid-cols-[1fr_1.4fr]">
        <h2 className="text-4xl sm:text-5xl">Nothing prints until you say so</h2>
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
            <li key={h} className="border-t-2 border-ink pt-3">
              <h3 className="mb-1 text-xl">
                {i + 1}. {h}
              </h3>
              <p className="text-muted">{b}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="wrap py-10">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-4xl sm:text-5xl">From the press</h2>
          <Link href="/gallery" className="link font-semibold">
            See the whole gallery
          </Link>
        </div>
        <ul className="flex snap-x gap-5 overflow-x-auto pb-6">
          {templates
            .filter((t) => t.inGallery)
            .slice(0, 9)
            .map((t) => (
              <li
                key={t.id}
                className="tile grid h-64 w-72 shrink-0 snap-start place-items-center bg-tint p-9"
              >
                <TemplateArt t={t} className="max-h-44 w-auto max-w-full" />
              </li>
            ))}
        </ul>
      </section>
    </>
  );
}

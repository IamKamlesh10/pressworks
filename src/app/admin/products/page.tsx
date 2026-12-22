import Link from "next/link";
import { ActionButton } from "@/components/ui/actions";
import { NewDivision } from "@/components/admin/product-editor";
import { ok } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";
export default async function Products() {
  const divisions = ok(
    await (
      await userClient()
    )
      .from("divisions")
      .select("*, products(id, name, slug, active, position, templates(count))")
      .order("position"),
  );
  return (
    <div className="wrap py-8">
      <h1 className="mb-2 text-4xl">Products</h1>
      <p className="mb-8 max-w-2xl text-muted">
        Each product covers every size and option through its settings, so there is never one entry
        per size. New divisions and products need no code.
      </p>
      {divisions.map((d) => (
        <section key={d.id} className="mb-8">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-2xl">{d.name}</h2>
            <Link className="link text-sm" href={`/admin/products/new?division=${d.id}`}>
              Add a product
            </Link>
          </div>
          <ul className="panel">
            {(
              d.products as {
                id: string;
                name: string;
                slug: string;
                active: boolean;
                position: number;
                templates: { count: number }[];
              }[]
            )
              .sort((a, b) => a.position - b.position)
              .map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-5 py-3 last:border-0"
                >
                  <Link className="link mr-auto font-semibold" href={`/admin/products/${p.id}`}>
                    {p.name}
                  </Link>
                  <span className="text-sm text-muted">{p.templates[0]?.count ?? 0} templates</span>
                  <span
                    className={`text-sm font-semibold ${p.active ? "text-good" : "text-muted"}`}
                  >
                    {p.active ? "On sale" : "Hidden"}
                  </span>
                  <ActionButton
                    className="btn btn-sm"
                    method="PATCH"
                    path={`/admin/products/${p.id}`}
                    body={{ active: !p.active }}
                  >
                    {p.active ? "Hide" : "Put on sale"}
                  </ActionButton>
                </li>
              ))}
            {!d.products.length && <li className="px-5 py-3 text-muted">No products yet.</li>}
          </ul>
        </section>
      ))}
      <NewDivision />
    </div>
  );
}

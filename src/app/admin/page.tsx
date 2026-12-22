import Link from "next/link";
import { day, FilesTag, STAGE_NAME, StageTag } from "@/components/ui/status";
import { money } from "@/core/orders/pricing";
import { STAGES, type Stage } from "@/core/types";
import { nextMidnight, startOf, validDay } from "@/lib/london-dates";
import { ok } from "@/server/platform/http";
import type { FullOrder } from "@/server/services/orders";
import { userClient } from "@/server/platform/supabase";

const SIZE = 25;
type Q = {
  stage?: string;
  q?: string;
  division?: string;
  from?: string;
  to?: string;
  files?: string;
  archived?: string;
  page?: string;
};
export default async function Jobs({ searchParams }: { searchParams: Promise<Q> }) {
  const f = await searchParams,
    db = await userClient(),
    page = Math.max(1, Math.floor(Number(f.page)) || 1),
    archived = f.archived === "1",
    stage = STAGES.includes(f.stage as Stage) ? (f.stage as Stage) : null;
  const divisions = ok(await db.from("divisions").select("id, name, slug").order("position")),
    division = divisions.find((d) => d.slug === f.division);
  let query = db
    .from("orders")
    .select("*, order_items!inner(*), proofs(version, status)", { count: "exact" });
  query = archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (stage) query = query.eq("stage", stage);
  if (division) query = query.eq("order_items.division_id", division.id);
  if (f.files === "ready") query = query.eq("files_status", "ready");
  if (validDay(f.from)) query = query.gte("created_at", startOf(f.from!));
  if (validDay(f.to)) query = query.lt("created_at", nextMidnight(f.to!));
  const term = f.q
    ?.trim()
    .replace(/[^\p{L}\p{N}@._+' -]/gu, "")
    .slice(0, 80);
  if (term)
    query = query.or(
      ["number", "customer_name", "customer_email", "company"]
        .map((c) => `${c}.ilike."%${term}%"`)
        .join(","),
    );
  const res = await query
    .order("created_at", { ascending: false })
    .range((page - 1) * SIZE, page * SIZE - 1);
  const orders = (res.error?.code === "PGRST103" ? [] : ok(res)) as unknown as FullOrder[],
    total = res.count ?? 0;
  const counts = await Promise.all(
    STAGES.map(
      async (s) =>
        [
          s,
          (
            await db
              .from("orders")
              .select("id", { count: "exact", head: true })
              .eq("stage", s)
              .is("archived_at", null)
          ).count ?? 0,
        ] as const,
    ),
  );
  const link = (o: Partial<Record<keyof Q, string | undefined>>) => {
    const x = Object.entries({ ...f, page: undefined, ...o }).filter(([, v]) => v) as [
      string,
      string,
    ][];
    return `/admin${x.length ? `?${new URLSearchParams(x)}` : ""}`;
  };
  return (
    <div className="wrap py-8">
      <h1 className="mb-6 text-4xl">{archived ? "Archive" : "Jobs"}</h1>
      {!archived && (
        <ul className="mb-6 grid grid-cols-3 gap-3 lg:grid-cols-6">
          {counts.map(([s, n]) => (
            <li key={s}>
              <Link
                aria-current={stage === s ? "true" : undefined}
                href={link({ stage: stage === s ? undefined : s })}
                className={`panel block p-3 sm:p-4 ${stage === s ? "border-accent bg-accent text-white" : "hover:border-accent"}`}
              >
                <span className="block font-head text-3xl font-bold tabular-nums">{n}</span>
                <span className="text-sm">{STAGE_NAME[s]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form className="panel mb-6 grid items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1fr_1fr_1fr_auto]">
        {stage && <input type="hidden" name="stage" value={stage} />}
        {archived && <input type="hidden" name="archived" value="1" />}
        <div>
          <label className="label" htmlFor="q">
            Order or customer
          </label>
          <input id="q" name="q" type="search" className="field" defaultValue={f.q} />
        </div>
        <div>
          <label className="label" htmlFor="division">
            Product type
          </label>
          <select id="division" name="division" className="field" defaultValue={f.division ?? ""}>
            <option value="">All</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="from">
            From
          </label>
          <input id="from" name="from" type="date" className="field" defaultValue={f.from} />
        </div>
        <div>
          <label className="label" htmlFor="to">
            To
          </label>
          <input id="to" name="to" type="date" className="field" defaultValue={f.to} />
        </div>
        <div>
          <label className="label" htmlFor="files">
            Files
          </label>
          <select id="files" name="files" className="field" defaultValue={f.files ?? ""}>
            <option value="">Any</option>
            <option value="ready">Ready to print</option>
          </select>
        </div>
        <button className="btn btn-primary">Filter</button>
      </form>
      <div className="mb-3 flex flex-wrap justify-between gap-2 text-sm">
        <p>
          {total} {total === 1 ? "job" : "jobs"}
          {(term || division || stage || f.from || f.to || f.files) && (
            <>
              {" "}
              matching.{" "}
              <Link className="link" href={archived ? "/admin?archived=1" : "/admin"}>
                Clear filters
              </Link>
            </>
          )}
        </p>
        <Link className="link" href={archived ? "/admin" : "/admin?archived=1"}>
          {archived ? "Back to live jobs" : "Open archive"}
        </Link>
      </div>
      {orders.length ? (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="eyebrow border-b border-line text-muted">
              <tr>
                {["Order", "Customer", "Job", "Stage", "Proof", "Print files", "Total"].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className={`px-4 py-3 font-normal ${h === "Total" ? "text-right" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const p = [...o.proofs].sort((a, b) => b.version - a.version)[0];
                return (
                  <tr key={o.id} className="border-t border-line align-top hover:bg-white">
                    <td className="px-4 py-3">
                      <Link className="link font-semibold" href={`/admin/orders/${o.id}`}>
                        {o.number}
                      </Link>
                      <span className="block text-sm text-muted">{day(o.created_at)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {o.customer_name}
                      <span className="block text-sm text-muted">
                        {o.company || o.customer_email}
                      </span>
                    </td>
                    <td className="max-w-72 px-4 py-3">
                      {o.order_items[0].quantity} × {o.order_items[0].description}
                    </td>
                    <td className="px-4 py-3">
                      <StageTag stage={o.stage} />
                    </td>
                    <td className="px-4 py-3">{p ? `v${p.version}` : "None"}</td>
                    <td className="px-4 py-3">
                      <FilesTag status={o.files_status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{money(o.total_pence)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="panel p-7">No jobs match these filters.</p>
      )}
      {total > SIZE && (
        <nav aria-label="Pages" className="mt-5 flex items-center gap-4">
          {page > 1 && (
            <Link className="btn btn-sm" href={link({ page: String(page - 1) })}>
              Newer
            </Link>
          )}
          <span>
            Page {page} of {Math.ceil(total / SIZE)}
          </span>
          {page * SIZE < total && (
            <Link className="btn btn-sm" href={link({ page: String(page + 1) })}>
              Older
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

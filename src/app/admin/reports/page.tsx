import { RevenueChart, type Day } from "@/components/admin/revenue-chart";
import { money } from "@/core/orders/pricing";
import { requireAdmin } from "@/server/platform/auth";
import { londonRange } from "@/lib/london-dates";
import { ok } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
interface Report {
  orders: number;
  net: number;
  vat: number;
  total: number;
  days: Day[];
  families: { name: string; orders: number; units: number; net: number; completed: number }[];
}
export default async function Reports({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdmin();
  const q = await searchParams,
    r = londonRange(q.from, q.to),
    d = ok(
      await serviceClient().rpc("report", { p_from: r.start, p_to: r.end }),
    ) as unknown as Report;
  const days: Day[] = [];
  for (
    const t = new Date(`${r.from}T12:00:00Z`), end = Date.parse(`${r.to}T12:00:00Z`);
    t.getTime() <= end && days.length < 366;
    t.setUTCDate(t.getUTCDate() + 1)
  ) {
    const k = t.toISOString().slice(0, 10);
    days.push(d.days.find((x) => x.day === k) ?? { day: k, total: 0, orders: 0 });
  }
  const most = Math.max(1, ...d.families.map((f) => f.net));
  return (
    <div className="wrap grid gap-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-4xl">Reports</h1>
        <form className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="from">
              From
            </label>
            <input id="from" type="date" name="from" className="field" defaultValue={r.from} />
          </div>
          <div>
            <label className="label" htmlFor="to">
              To
            </label>
            <input id="to" type="date" name="to" className="field" defaultValue={r.to} />
          </div>
          <button className="btn btn-primary">Show</button>
        </form>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Paid orders", d.orders.toLocaleString("en-GB")],
          ["Takings including VAT", money(d.total)],
          ["Net revenue", money(d.net)],
          ["Average order", money(d.orders ? d.total / d.orders : 0)],
        ].map(([k, v]) => (
          <div key={k} className="panel p-4">
            <dt className="eyebrow mb-2 text-muted">{k}</dt>
            <dd className="font-head text-2xl font-bold sm:text-3xl">{v}</dd>
          </div>
        ))}
      </dl>
      <section className="panel p-5">
        <h2 className="mb-2 text-2xl">Takings per day</h2>
        {d.orders ? (
          <RevenueChart days={days} />
        ) : (
          <p className="text-muted">There are no paid orders in this period.</p>
        )}
      </section>
      <section className="panel overflow-x-auto p-5">
        <h2 className="mb-3 text-2xl">Throughput by product family</h2>
        <table className="w-full min-w-[620px] text-left tabular-nums">
          <thead className="eyebrow text-muted [&_th]:font-normal">
            <tr>
              <th scope="col" className="py-2">
                Family
              </th>
              <th scope="col" className="w-2/5">
                Net revenue
              </th>
              <th scope="col" className="text-right">
                Orders
              </th>
              <th scope="col" className="text-right">
                Completed
              </th>
              <th scope="col" className="text-right">
                Units
              </th>
            </tr>
          </thead>
          <tbody>
            {d.families.map((f) => (
              <tr key={f.name} className="border-t border-line">
                <th scope="row" className="py-2.5 pr-4 font-semibold">
                  {f.name}
                </th>
                <td>
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="h-3.5 rounded-r-[4px] bg-chart"
                      style={{ width: `${(f.net / most) * 65}%` }}
                    />
                    {money(f.net)}
                  </span>
                </td>
                <td className="text-right">{f.orders}</td>
                <td className="text-right">{f.completed}</td>
                <td className="text-right">{f.units.toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel p-5">
        <h2 className="mb-2 text-2xl">Accounting</h2>
        <p className="mb-4 max-w-xl">
          Download the paid orders for this period as a sales invoice file for Xero.
        </p>
        <a className="btn" href={`/api/v1/admin/export/xero?from=${r.from}&to=${r.to}`}>
          Download Xero CSV
        </a>
      </section>
    </div>
  );
}

import { requireAdmin } from "@/server/auth";
import { ok, route } from "@/server/http";
import { londonRange } from "@/server/dates";
import type { FullOrder } from "@/server/orders";
import { serviceClient } from "@/server/supabase";
import { xeroCsv } from "@/server/xero";
export const GET = route(async (req) => {
  await requireAdmin();
  const q = new URL(req.url).searchParams, r = londonRange(q.get("from"), q.get("to")), all: FullOrder[] = [];
  for (let i = 0; ; i += 500) {
    const page = ok(await serviceClient().from("orders").select("*, order_items(*)").eq("payment_status", "paid").gte("paid_at", r.start).lt("paid_at", r.end).order("paid_at").order("id").range(i, i + 499)) as unknown as FullOrder[];
    all.push(...page);
    if (page.length < 500) break;
  }
  return new Response("\uFEFF" + xeroCsv(all), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="xero-invoices_${r.from}_${r.to}.csv"` } });
});

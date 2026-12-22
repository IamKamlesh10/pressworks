import "server-only";
import type { ProofEvent } from "@/components/orders/proofs";
import { ok } from "@/server/platform/http";
import type { FullOrder, Item } from "@/server/services/orders";
import { userClient } from "@/server/platform/supabase";

/** Reads an order as the signed-in person, so row-level security decides what is visible. */
export async function readOrder(id: string) {
  const db = await userClient();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db
    .from("orders")
    .select("*, order_items(*), proofs(*)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const [events, timeline, product] = await Promise.all([
    db.from("proof_events").select("*").eq("order_id", id).order("id", { ascending: false }),
    db.from("order_events").select("*").eq("order_id", id).order("id", { ascending: false }),
    db.from("products").select("*").eq("id", data.order_items[0].product_id).maybeSingle(),
  ]);
  const order = data as unknown as FullOrder;
  order.proofs.sort((a, b) => b.version - a.version);
  return {
    order,
    item: order.order_items[0] as Item,
    events: ok(events) as ProofEvent[],
    timeline: ok(timeline) as { id: number; message: string; created_at: string }[],
    product: product.data,
  };
}
export function itemRows(
  i: Item,
  product: {
    spec?: {
      materials: { id: string; label: string }[];
      finishes: { id: string; label: string }[];
    };
  } | null,
): [string, string][] {
  const f = (l: { id: string; label: string }[] | undefined, id: string) =>
    l?.find((x) => x.id === id)?.label ?? id;
  return [
    ["Size", `${i.config.widthMm} × ${i.config.heightMm} mm`],
    [
      "Shape",
      { rect: "Square corners", rounded: "Rounded corners", ellipse: "Circle or oval" }[
        i.config.shape
      ],
    ],
    ["Material", f(product?.spec?.materials, i.config.material)],
    ["Finish", f(product?.spec?.finishes, i.config.finish)],
    ["Quantity", i.quantity.toLocaleString("en-GB")],
    ...(i.data_rows ? [["Data file", `${i.data_rows.length} rows`] as [string, string]] : []),
  ];
}

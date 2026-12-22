import "server-only";
import { notFound, redirect } from "next/navigation";
import { Studio } from "@/components/studio/studio";
import { designSchema } from "@/core/types";
import type { Profile } from "@/server/platform/auth";
import { toProduct, toTemplate } from "@/server/services/catalogue";
import { ok } from "@/server/platform/http";
import { readOrder } from "@/server/services/order-details";
import { serviceClient } from "@/server/platform/supabase";

/** The studio opened on an existing order, for the customer or for staff. */
export async function ReviseArtwork({
  id,
  user,
  back,
}: {
  id: string;
  user: Profile;
  back: string;
}) {
  const r = await readOrder(id);
  if (!r || (r.order.user_id !== user.id && user.role !== "admin")) notFound();
  const { order: o, item, events } = r;
  if (!["order", "artwork", "proof"].includes(o.stage)) redirect(back);
  const db = serviceClient(),
    [prod, tpl] = await Promise.all([
      db.from("products").select("*").eq("id", item.product_id).single(),
      db.from("templates").select("*").eq("product_id", item.product_id).eq("active", true),
    ]);
  const design = designSchema.parse(o.proofs[0]?.design ?? item.design),
    ids = design.elements.flatMap((e) => (e.type === "image" ? [e.assetId] : []));
  const assets = ok(
    await db
      .from("assets")
      .select("id, width_px, height_px")
      .eq("user_id", o.user_id)
      .in("id", ids),
  );
  // The order's own print settings, not today's catalogue ones.
  const product = { ...toProduct(ok(prod)), print: item.print };
  return (
    <Studio
      product={product}
      templates={ok(tpl).map(toTemplate)}
      signedIn
      isAdmin={user.role === "admin"}
      initialConfig={{ ...item.config, variableData: false }}
      initialDesign={design}
      initialSample={null}
      pixels={Object.fromEntries(
        assets.map((a) => [a.id, { width: a.width_px, height: a.height_px }]),
      )}
      resume={false}
      startUpload={!!design.upload}
      revise={{
        orderId: o.id,
        number: o.number,
        back,
        note: events.find((e) => e.action === "changes_requested")?.note ?? null,
        rows: item.data_rows,
      }}
    />
  );
}

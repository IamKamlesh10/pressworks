import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, AutoRefresh } from "@/components/ui/actions";
import { ProofHistory, ProofImage, Spec } from "@/components/orders/proofs";
import { StageControls } from "@/components/admin/stage-controls";
import { FilesTag, Pipeline, when } from "@/components/ui/status";
import { money } from "@/core/orders/pricing";
import { ok } from "@/server/platform/http";
import { itemRows, readOrder } from "@/server/services/order-details";
import { userClient } from "@/server/platform/supabase";

const size = (n: number) =>
  n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
interface PrintFile {
  id: string;
  kind: string;
  name: string;
  size_bytes: number;
}
export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params,
    r = await readOrder(id);
  if (!r) notFound();
  const { order: o, item, events, timeline, product } = r,
    files = ok(
      await (
        await userClient()
      )
        .from("print_files")
        .select("*")
        .eq("order_id", id)
        .order("row_index", { nullsFirst: true })
        .order("name"),
    ) as PrintFile[];
  const zip = files.find((f) => f.kind === "zip"),
    main = files.filter((f) => f.kind === "pdf" || f.kind === "png"),
    rows = files.filter((f) => f.kind === "row_pdf"),
    shown = o.proofs.find((p) => p.status === "approved") ?? o.proofs[0],
    upload = (shown?.design ?? item.design).upload;
  const file = (f: PrintFile) => (
    <li key={f.id} className="flex items-center justify-between gap-4 border-t border-line py-2">
      <a className="link min-w-0 break-all" href={`/api/v1/admin/files/${f.id}`}>
        {f.name}
      </a>
      <span className="shrink-0 text-sm text-muted">{size(f.size_bytes)}</span>
    </li>
  );
  return (
    <div className="wrap grid gap-8 py-8">
      {o.files_status === "generating" && <AutoRefresh />}
      <header>
        <p className="mb-2">
          <Link className="link" href="/admin">
            Jobs
          </Link>
        </p>
        <div className="mb-5 flex flex-wrap items-baseline gap-x-5">
          <h1 className="text-5xl">{o.number}</h1>
          <p className="text-lg text-muted">
            {item.quantity.toLocaleString("en-GB")} × {item.description}
          </p>
        </div>
        <Pipeline stage={o.stage} />
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px]">
        <div className="grid min-w-0 gap-8">
          <section className="panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">Print files</h2>
              <FilesTag status={o.files_status} />
            </div>
            {o.files_status === "locked" && <p>Locked until the customer approves a proof.</p>}
            {o.files_status === "generating" && (
              <p>Making the files now. This page updates by itself.</p>
            )}
            {o.files_status === "failed" && (
              <p role="alert" className="mb-3 text-accent-dark">
                The files could not be made: {o.files_error}
              </p>
            )}
            {files.length > 0 && (
              <>
                <div className="mb-4 flex flex-wrap gap-2">
                  {zip && (
                    <a className="btn btn-primary" href={`/api/v1/admin/files/${zip.id}`}>
                      Download everything ({size(zip.size_bytes)})
                    </a>
                  )}
                </div>
                <ul>{main.map(file)}</ul>
                {rows.length > 0 && (
                  <details className="mt-3">
                    <summary className="font-semibold">One file per row ({rows.length})</summary>
                    <ul className="mt-2 max-h-96 overflow-y-auto pr-2">{rows.map(file)}</ul>
                  </details>
                )}
              </>
            )}
            {o.proofs.some((p) => p.status === "approved") && (
              <div className="mt-4">
                <ActionButton
                  className="btn btn-sm"
                  method="PATCH"
                  path={`/admin/orders/${o.id}`}
                  body={{ action: "regenerate" }}
                >
                  Make the files again
                </ActionButton>
              </div>
            )}
          </section>
          {shown && (
            <section className="panel">
              <ProofImage p={shown} />
              <div className="p-5">
                <h2 className="text-2xl">
                  Proof v{shown.version}
                  {shown.status === "approved" && ", approved"}
                </h2>
                {shown.notes.map((n) => (
                  <p key={n} className="mt-3 border-l-4 border-[#f3a712] bg-white p-3">
                    {n}
                  </p>
                ))}
                {upload && (
                  <p className="mt-3">
                    <a className="link" href={`/api/v1/assets/${upload.assetId}?download`}>
                      Download the customer’s original file
                    </a>
                  </p>
                )}
              </div>
            </section>
          )}
          {o.proofs.length > 0 && <ProofHistory proofs={o.proofs} events={events} />}
        </div>
        <aside className="grid gap-6">
          <section className="panel p-5">
            <h2 className="mb-3 text-xl">Next step</h2>
            <StageControls id={o.id} stage={o.stage} filesReady={o.files_status === "ready"} />
            <div className="mt-3 flex flex-wrap gap-2">
              {["order", "artwork", "proof"].includes(o.stage) && (
                <Link className="btn" href={`/admin/orders/${o.id}/artwork`}>
                  Edit artwork
                </Link>
              )}
              {o.stage === "order" && (
                <ActionButton
                  className="btn btn-primary"
                  path={`/orders/${o.id}/proofs`}
                  busy="Making the proof…"
                >
                  Create proof from order
                </ActionButton>
              )}
              {["completed", "quote"].includes(o.stage) && (
                <ActionButton
                  className="btn"
                  method="PATCH"
                  path={`/admin/orders/${o.id}`}
                  body={{ action: "archive", archived: !o.archived_at }}
                >
                  {o.archived_at ? "Restore from archive" : "Archive"}
                </ActionButton>
              )}
            </div>
          </section>
          <section className="panel p-5">
            <h2 className="mb-3 text-xl">Specification</h2>
            <Spec
              rows={[
                ...itemRows(item, product),
                ["Bleed", `${item.print.bleedMm} mm`],
                ["Resolution", `${item.print.dpi} dpi`],
              ]}
            />
          </section>
          <section className="panel p-5">
            <h2 className="mb-2 text-xl">Customer</h2>
            <p>
              {o.customer_name}
              <br />
              {o.company && (
                <>
                  {o.company}
                  <br />
                </>
              )}
              <a className="link break-all" href={`mailto:${o.customer_email}`}>
                {o.customer_email}
              </a>
              <br />
              {o.address.line1}
              <br />
              {o.address.line2 && (
                <>
                  {o.address.line2}
                  <br />
                </>
              )}
              {o.address.city} {o.address.postcode}
            </p>
          </section>
          <section className="panel p-5">
            <h2 className="mb-3 text-xl">Payment</h2>
            <Spec
              rows={[
                ["Status", o.payment_status === "paid" ? "Paid" : "Unpaid"],
                [
                  "Method",
                  { stripe: "Stripe", offline: "Offline", test: "Test checkout" }[
                    o.payment_method ?? ""
                  ] ?? "None yet",
                ],
                ["Net", money(o.net_pence)],
                ["VAT", money(o.vat_pence)],
                ["Total", money(o.total_pence)],
              ]}
            />
            {o.payment_reference && (
              <p className="mt-2 break-all text-sm text-muted">{o.payment_reference}</p>
            )}
            <a className="btn btn-sm mt-3" href={`/api/v1/orders/${o.id}/invoice`}>
              {o.payment_status === "paid" ? "Invoice" : "Quote"}
            </a>
          </section>
          <section className="panel p-5">
            <h2 className="mb-2 text-xl">History</h2>
            <ol>
              {timeline.map((e) => (
                <li key={e.id} className="border-t border-line py-2">
                  {e.message}
                  <p className="text-sm text-muted">{when(e.created_at)}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

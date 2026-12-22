import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/actions";
import { ProofDecision } from "@/components/orders/proof-decision";
import { ProofHistory, ProofImage, Spec } from "@/components/orders/proofs";
import { day, Pipeline, when } from "@/components/ui/status";
import { money } from "@/core/orders/pricing";
import { currentUser } from "@/server/platform/auth";
import { itemRows, readOrder } from "@/server/services/order-details";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params,
    user = (await currentUser())!,
    r = await readOrder(id);
  if (!r || r.order.user_id !== user.id) notFound();
  const { order: o, item, events, timeline, product } = r,
    [latest] = o.proofs,
    approved = o.proofs.find((p) => p.status === "approved"),
    shown = approved ?? latest;
  const said = {
    quote: "Pay to start this order.",
    order: "We have your payment and are preparing your proof.",
    artwork: "We are working on your changes. You can also edit the artwork yourself.",
    proof: "Check your proof. Printing starts once you approve it.",
    production: "You approved the proof and the job is being made.",
    completed: "This job is finished.",
  }[o.stage];
  return (
    <div className="wrap grid gap-10 py-10">
      <header>
        <p className="mb-2">
          <Link className="link" href="/account">
            My account
          </Link>
        </p>
        <h1 className="text-5xl">{o.number}</h1>
        <p className="mt-2 mb-6 text-lg text-muted">{said}</p>
        <Pipeline stage={o.stage} />
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="grid gap-8">
          {shown && (
            <section className="panel">
              <ProofImage p={shown} />
              <div className="grid gap-4 p-6">
                <h2 className="text-2xl">
                  Proof v{shown.version}
                  {shown.status === "approved" && ", approved"}
                </h2>
                {item.data_rows && (
                  <p>Showing row 1 of {item.data_rows.length}. Every row was checked to fit.</p>
                )}
                {shown.notes.map((n) => (
                  <p key={n} className="border-l-4 border-[#f3a712] bg-white p-3">
                    {n}
                  </p>
                ))}
                {latest.status === "pending" && (
                  <ProofDecision
                    key={latest.id}
                    proofId={latest.id}
                    version={latest.version}
                    editHref={`/account/orders/${o.id}/artwork`}
                  />
                )}
                {o.stage === "artwork" && (
                  <p>
                    <Link className="btn btn-primary" href={`/account/orders/${o.id}/artwork`}>
                      Edit the artwork
                    </Link>
                  </p>
                )}
              </div>
            </section>
          )}
          {o.proofs.length > 0 && <ProofHistory proofs={o.proofs} events={events} />}
        </div>
        <aside className="grid gap-6">
          <section className="panel p-5">
            <h2 className="mb-3 text-xl">{item.description}</h2>
            <Spec
              rows={[
                ...itemRows(item, product),
                ["Ordered", day(o.created_at)],
                ["VAT", money(o.vat_pence)],
                ["Total", money(o.total_pence)],
              ]}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {o.payment_status === "unpaid" && (
                <ActionButton className="btn btn-primary" path={`/orders/${o.id}/pay`}>
                  Pay {money(o.total_pence)}
                </ActionButton>
              )}
              <a className="btn" href={`/api/v1/orders/${o.id}/invoice`}>
                {o.payment_status === "paid" ? "Download invoice" : "Download quote"}
              </a>
              {approved && (
                <ActionButton
                  className="btn btn-primary"
                  path={`/orders/${o.id}/reorder`}
                  busy="Reordering…"
                >
                  Reorder
                </ActionButton>
              )}
            </div>
          </section>
          <section className="panel p-5">
            <h2 className="mb-2 text-xl">Delivering to</h2>
            <p>
              {o.customer_name}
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

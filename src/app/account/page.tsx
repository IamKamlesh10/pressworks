/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ActionButton } from "@/components/ui/actions";
import { day, PROOF_NAME, StageTag } from "@/components/ui/status";
import { money } from "@/core/orders/pricing";
import type { Config, Design } from "@/core/types";
import { currentUser } from "@/server/platform/auth";
import { ok } from "@/server/platform/http";
import type { FullOrder } from "@/server/services/orders";
import { userClient } from "@/server/platform/supabase";

interface SavedDesign {
  id: string;
  name: string;
  score: number;
  approved: boolean;
  updated_at: string;
  config: Config;
  design: Design;
  products: { slug: string; name: string } | null;
}
export default async function Account() {
  const user = (await currentUser())!,
    db = await userClient();
  const [o, d] = await Promise.all([
    db
      .from("orders")
      .select("*, order_items(*), proofs(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("designs")
      .select("*, products(slug, name)")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(60),
  ]);
  const orders = ok(o) as unknown as FullOrder[],
    designs = ok(d) as unknown as SavedDesign[];
  const active = orders
      .filter((x) => ["proof", "artwork"].includes(x.stage))
      .map((x) => ({ o: x, p: [...x.proofs].sort((a, b) => b.version - a.version)[0] }))
      .filter((x) => x.p),
    waiting = active.filter((x) => x.p.status === "pending").length;
  const complete = [
    user.full_name,
    user.address.line1,
    user.address.city,
    user.address.postcode,
  ].every(Boolean);
  return (
    <div className="wrap grid gap-14 py-10">
      <header className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <h1 className="text-4xl sm:text-4xl">
            Hello
            {user.full_name && (
              <>
                , <em>{user.full_name.split(" ")[0]}</em>
              </>
            )}
          </h1>
          <p className="mt-3 text-lg text-muted">
            {waiting
              ? `${waiting} proof${waiting > 1 ? "s are" : " is"} waiting for you.`
              : "Nothing is waiting for you right now."}
          </p>
        </div>
        <section aria-label="Profile" className="panel p-4 text-sm">
          <p className="font-semibold">{user.company || user.full_name || user.email}</p>
          <p className="text-muted">{user.email}</p>
          <p className="mt-1">
            {complete ? (
              <span className="text-good">✓ Profile complete</span>
            ) : (
              "Add your address for faster checkout"
            )}
            . Customer since {day(user.created_at)}.{" "}
            <Link className="link font-semibold" href="/account/profile">
              Edit profile
            </Link>
          </p>
        </section>
      </header>
      <section>
        <h2 className="mb-4 text-2xl">
          Active <em>proofs</em>
        </h2>
        {active.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {active.map(({ o, p }) => (
              <li key={o.id} className="panel overflow-hidden">
                <Link href={`/account/orders/${o.id}`} className="tile block">
                  <div className="grid h-52 place-items-center bg-tint p-7">
                    <img
                      src={`/api/v1/proofs/${p.id}/preview`}
                      alt={`Proof v${p.version} for ${o.number}`}
                      className="art max-h-36 max-w-full"
                    />
                  </div>
                  <div className="p-4">
                    <p className="font-semibold">
                      {o.number} v{p.version}: {PROOF_NAME[p.status].toLowerCase()}
                    </p>
                    <p className="truncate text-sm text-muted">{o.order_items[0].description}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">
            {orders.length
              ? "None of your proofs need attention."
              : "Proofs appear here once you place an order."}
          </p>
        )}
      </section>
      <section>
        <h2 className="mb-4 text-2xl">
          Your <em>orders</em>
        </h2>
        {orders.length ? (
          <ul className="border-b border-line">
            {orders.map((x) => {
              const approved = x.proofs.some((p) => p.status === "approved");
              return (
                <li
                  key={x.id}
                  className="grid items-center gap-x-6 gap-y-2 border-t border-line py-4 sm:grid-cols-[7rem_1fr_auto] lg:grid-cols-[7rem_1fr_8rem_7rem_17rem]"
                >
                  <div>
                    <Link className="link font-semibold" href={`/account/orders/${x.id}`}>
                      {x.number}
                    </Link>
                    <p className="text-sm text-muted">{day(x.created_at)}</p>
                  </div>
                  <p className="min-w-0">
                    {x.order_items[0].quantity.toLocaleString("en-GB")} ×{" "}
                    {x.order_items[0].description}
                  </p>
                  <div>
                    <StageTag stage={x.stage} />
                  </div>
                  <p className="font-semibold tabular-nums">{money(x.total_pence)}</p>
                  <div className="flex flex-wrap gap-2 sm:col-span-3 lg:col-span-1 lg:justify-end">
                    {x.payment_status === "unpaid" ? (
                      <ActionButton className="btn btn-sm btn-primary" path={`/orders/${x.id}/pay`}>
                        Pay now
                      </ActionButton>
                    ) : (
                      <a className="btn btn-sm" href={`/api/v1/orders/${x.id}/invoice`}>
                        Invoice
                      </a>
                    )}
                    {approved && (
                      <ActionButton
                        className="btn btn-sm btn-primary"
                        path={`/orders/${x.id}/reorder`}
                        busy="Reordering…"
                      >
                        Reorder
                      </ActionButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="panel p-7">
            <p className="mb-4">You have not ordered anything yet.</p>
            <Link className="btn btn-primary" href="/#products">
              Browse products
            </Link>
          </div>
        )}
      </section>
      <section>
        <h2 className="mb-4 text-2xl">
          Saved <em>designs</em>
        </h2>
        {designs.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((x) => (
              <li key={x.id} className="panel flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-lg leading-tight">{x.name}</h3>
                  <span className="text-right" title="Print readiness">
                    <strong
                      className={`font-head text-2xl tabular-nums ${x.score === 100 ? "text-good" : "text-warn"}`}
                    >
                      {x.score}
                    </strong>
                    <span className="block text-xs text-muted">ready of 100</span>
                  </span>
                </div>
                <p className="my-3 text-sm text-muted">
                  {x.config.widthMm} × {x.config.heightMm} mm, quantity {x.config.quantity}.{" "}
                  {x.approved ? "Approved artwork" : "Draft"}, {day(x.updated_at)}
                </p>
                <div className="mt-auto flex gap-2">
                  {x.products && (
                    <Link className="btn btn-sm" href={`/studio/${x.products.slug}?design=${x.id}`}>
                      {x.approved ? "Use again" : "Open"}
                    </Link>
                  )}
                  <ActionButton
                    className="btn btn-sm border-transparent"
                    method="DELETE"
                    path={`/designs/${x.id}`}
                    confirm={`Delete “${x.name}”? Orders that used it are not affected.`}
                  >
                    Delete
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Designs you save, and artwork you approve, are kept here.</p>
        )}
      </section>
    </div>
  );
}

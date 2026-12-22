import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/ui/actions";
import { money } from "@/core/orders/pricing";
import { currentUser } from "@/server/platform/auth";
import { env } from "@/server/platform/env";
import { getOrderFor } from "@/server/services/orders";
export const metadata = { title: "Test payment" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params,
    user = await currentUser();
  if (!user) redirect(`/login?next=/checkout/test/${id}`);
  if (!env.demoPayments) notFound();
  const o = await getOrderFor(user, id).catch(() => notFound());
  if (o.payment_status !== "unpaid") redirect(`/account/orders/${id}`);
  return (
    <div className="wrap grid place-items-center py-16">
      <div className="panel w-full max-w-md p-7">
        <h1 className="text-4xl">Test payment</h1>
        <p className="my-4 border-l-4 border-[#f3a712] bg-white p-3">
          This site is in test mode. No card is needed and no money is taken.
        </p>
        <p className="flex justify-between border-y border-line py-3">
          <span>{o.number}</span>
          <strong>{money(o.total_pence)}</strong>
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ActionButton
            className="btn btn-primary"
            path={`/orders/${id}/pay?test=1`}
            busy="Confirming and making your proof…"
          >
            Pay {money(o.total_pence)}
          </ActionButton>
          <Link className="btn" href={`/account/orders/${id}`}>
            Pay later
          </Link>
        </div>
      </div>
    </div>
  );
}

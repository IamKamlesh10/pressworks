"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { money, priceFor, validateConfig } from "@/core/orders/pricing";
import type { Product } from "@/core/types";
import { api, ApiError } from "@/lib/api-client";
import { SHAPE_NAME } from "@/components/studio/configurator";
import { draftKey } from "@/components/studio/draft";
import type { Draft } from "@/components/studio/types";

interface Me {
  full_name: string;
  company: string;
  address: { line1?: string; line2?: string; city?: string; postcode?: string };
}
export function Checkout({ product: p, me }: { product: Product; me: Me | null }) {
  const router = useRouter(),
    [d, setD] = useState<Draft | null | undefined>(undefined),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string[]>([]);
  useEffect(() => {
    try {
      setD(JSON.parse(localStorage.getItem(draftKey(p.slug)) ?? "null"));
    } catch {
      setD(null);
    }
  }, [p.slug]);
  if (d === undefined) return <p className="py-10 text-muted">Loading your design…</p>;
  const back = `/studio/${p.slug}?resume=1`,
    config =
      d && (d.csv ? { ...d.config, quantity: d.csv.rows.length, variableData: true } : d.config);
  if (
    !d ||
    !config ||
    validateConfig(p.spec, config).length ||
    (!d.design.elements.length && !d.design.upload)
  )
    return (
      <div className="panel p-8">
        <p className="mb-4">There is no finished design in this browser yet.</p>
        <Link className="btn btn-primary" href={`/p/${p.slug}`}>
          Start with a size
        </Link>
      </div>
    );
  const x = priceFor(p.spec, p.pricing, config),
    name = (l: { id: string; label: string }[], id: string) =>
      l.find((o) => o.id === id)?.label ?? id;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError([]);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const r = await api<{ payUrl: string }>("/orders", {
        productId: p.id,
        config,
        design: d.design,
        csv: d.csv?.text ?? null,
        name: f.name,
        company: f.company,
        address: { line1: f.line1, line2: f.line2, city: f.city, postcode: f.postcode },
        expectedTotal: x.total,
      });
      try {
        localStorage.removeItem(draftKey(p.slug));
      } catch {}
      if (r.payUrl.startsWith("http")) window.location.assign(r.payUrl);
      else router.push(r.payUrl);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503)
        try {
          localStorage.removeItem(draftKey(p.slug));
        } catch {} // the order was saved; only payment is unavailable
      setError([(err as Error).message]);
      setBusy(false);
      if (err instanceof ApiError && err.status === 409) router.refresh();
    }
  };
  const rows = [
    ["Size", `${config.widthMm} × ${config.heightMm} mm`],
    ["Shape", SHAPE_NAME[config.shape]],
    ["Material", name(p.spec.materials, config.material)],
    ["Finish", name(p.spec.finishes, config.finish)],
    ["Artwork", d.design.upload ? d.design.upload.name : "Designed in the studio"],
    ...(d.csv ? [["Data", `${d.csv.name}, ${d.csv.rows.length} rows`]] : []),
    ["Quantity", config.quantity.toLocaleString("en-GB")],
  ];
  const input = (
    k: string,
    label: string,
    v = "",
    o: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div>
      <label className="label" htmlFor={k}>
        {label}
      </label>
      <input id={k} name={k} className="field" defaultValue={v} maxLength={120} {...o} />
    </div>
  );
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_420px]">
      {me ? (
        <form id="checkout" onSubmit={submit} className="grid gap-4">
          <h2 className="text-2xl">Where should we send it?</h2>
          {input("name", "Name", me.full_name, { required: true, autoComplete: "name" })}
          {input("company", "Company (optional)", me.company, { autoComplete: "organization" })}
          {input("line1", "Address", me.address.line1, {
            required: true,
            autoComplete: "address-line1",
          })}
          {input("line2", "Address line 2 (optional)", me.address.line2, {
            autoComplete: "address-line2",
          })}
          <div className="grid grid-cols-2 gap-4">
            {input("city", "Town or city", me.address.city, {
              required: true,
              autoComplete: "address-level2",
            })}
            {input("postcode", "Postcode", me.address.postcode, {
              required: true,
              autoComplete: "postal-code",
              maxLength: 8,
            })}
          </div>
          <p className="text-sm text-muted">We deliver within the UK.</p>
        </form>
      ) : (
        <div className="panel p-7">
          <h2 className="text-2xl">Create an account to place your order</h2>
          <p className="my-3 text-muted">
            It keeps your proofs, invoices and artwork together, so next time you can reorder in one
            click. Your design is saved while you do this.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link className="btn btn-primary" href={`/signup?next=/checkout/${p.slug}`}>
              Create account
            </Link>
            <Link className="btn" href={`/login?next=/checkout/${p.slug}`}>
              Sign in
            </Link>
          </div>
        </div>
      )}
      <section className="panel p-6" aria-label="Order summary">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl">{p.name}</h2>
          <Link className="link text-sm" href={back}>
            Edit
          </Link>
        </div>
        <dl className="text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-t border-line py-2">
              <dt className="text-muted">{k}</dt>
              <dd className="min-w-0 truncate text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <dl className="mt-3 border-t border-ink pt-3 tabular-nums">
          {(
            [
              ["Printing", x.net - x.setupNet + x.discountNet],
              ...(x.discountNet
                ? [[`Volume discount, ${x.discountPercent}%`, -x.discountNet]]
                : []),
              ["Job setup", x.setupNet],
              ["UK delivery", 0],
              ["VAT at 20%", x.vat],
            ] as [string, number][]
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between py-1">
              <dt>{k}</dt>
              <dd>{k === "UK delivery" ? "Included" : money(v)}</dd>
            </div>
          ))}
          <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
            <dt className="font-semibold">Total to pay</dt>
            <dd className="font-head text-3xl font-bold">{money(x.total)}</dd>
          </div>
        </dl>
        {error.map((e) => (
          <p key={e} role="alert" className="mt-3 font-semibold text-accent-dark">
            {e}
          </p>
        ))}
        {me && (
          <button form="checkout" className="btn btn-primary mt-4 w-full" disabled={busy}>
            {busy ? "Preparing your order…" : `Pay ${money(x.total)}`}
          </button>
        )}
        <p className="mt-3 text-sm text-muted">You approve a proof before anything is printed.</p>
      </section>
    </div>
  );
}

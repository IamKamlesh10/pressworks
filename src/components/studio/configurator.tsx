"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useId, useState } from "react";
import { defaultConfig, money, priceFor, unitMoney, validateConfig } from "@/core/orders/pricing";
import type { Config, Product, Shape } from "@/core/types";

export interface Sample {
  id: string;
  productId: string;
  name: string;
  config: { widthMm: number; heightMm: number; shape: Shape };
}
export const studioUrl = (slug: string, c: Config, extra: Record<string, string> = {}) =>
  `/studio/${slug}?${new URLSearchParams({ w: String(c.widthMm), h: String(c.heightMm), shape: c.shape, material: c.material, finish: c.finish, qty: String(c.quantity), ...extra })}`;
export const SHAPE_NAME: Record<Shape, string> = {
  rect: "Square corners",
  rounded: "Rounded corners",
  ellipse: "Circle or oval",
};

/** Size, options and quantity. Used by the product page and inside the studio. */
export function ConfigFields({
  product: p,
  value: c,
  onChange,
  lockQuantity,
  compact,
}: {
  product: Product;
  value: Config;
  onChange: (c: Config) => void;
  lockQuantity?: boolean;
  compact?: boolean;
}) {
  const id = useId(),
    set = (o: Partial<Config>) => onChange({ ...c, ...o }),
    num = (v: string) => (v === "" ? NaN : Number(v));
  const round = c.shape === "ellipse",
    portrait = c.heightMm > c.widthMm;
  const choice = "min-h-11 rounded-sm border px-3 py-1.5 text-sm font-semibold";
  const on = "border-accent bg-accent text-white",
    off = "border-edge bg-white hover:border-accent";
  return (
    <div className="grid gap-5">
      <fieldset>
        <legend className="label">Size</legend>
        <div className="mb-2 flex flex-wrap gap-2">
          {p.spec.presets.map((s) => {
            const sel = s.w === c.widthMm && s.h === c.heightMm;
            return (
              <button
                key={s.label}
                type="button"
                aria-pressed={sel}
                className={`${choice} ${sel ? on : off}`}
                onClick={() => set({ widthMm: s.w, heightMm: s.h })}
              >
                {s.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-end gap-2">
          {(["widthMm", "heightMm"] as const).map((k) => (
            <label key={k} className="flex-1 text-sm">
              {k === "widthMm" ? "Width" : "Height"} (mm)
              <input
                className="field tabular-nums"
                type="number"
                inputMode="numeric"
                min={1}
                step={p.spec.stepMm}
                value={Number.isNaN(c[k]) ? "" : c[k]}
                onChange={(e) => set({ [k]: num(e.target.value) })}
              />
            </label>
          ))}
          <button
            type="button"
            className="btn min-w-28 px-2 text-sm"
            disabled={c.widthMm === c.heightMm}
            aria-label={`Orientation: ${portrait ? "portrait" : "landscape"}. Rotate the sheet`}
            onClick={() => set({ widthMm: c.heightMm, heightMm: c.widthMm })}
          >
            {portrait ? "↻ Landscape" : "↻ Portrait"}
          </button>
        </div>
        <p className="mt-1.5 text-sm text-muted">
          Any size with sides from {p.spec.shortMm.min} to {p.spec.longMm.max} mm
          {p.spec.shortMm.max < p.spec.longMm.max
            ? `, shorter side up to ${p.spec.shortMm.max} mm`
            : ""}
          .
        </p>
      </fieldset>
      {p.spec.shapes.length > 1 && (
        <fieldset>
          <legend className="label">Shape</legend>
          <div className="flex flex-wrap gap-2">
            {p.spec.shapes.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={c.shape === s}
                className={`${choice} ${c.shape === s ? on : off}`}
                onClick={() => set({ shape: s })}
              >
                {s === "ellipse" && round && c.widthMm === c.heightMm ? "Circle" : SHAPE_NAME[s]}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className={`grid gap-4 ${compact ? "" : "sm:grid-cols-2"}`}>
        {(
          [
            ["material", "Material", p.spec.materials],
            ["finish", "Finish", p.spec.finishes],
          ] as const
        ).map(([k, l, list]) => (
          <div key={k}>
            <label className="label" htmlFor={`${id}${k}`}>
              {l}
            </label>
            <select
              id={`${id}${k}`}
              className="field"
              value={c[k]}
              onChange={(e) => set({ [k]: e.target.value })}
            >
              {list.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <Quantity product={p} value={c} onChange={onChange} locked={lockQuantity} />
    </div>
  );
}
function Quantity({
  product: p,
  value: c,
  onChange,
  locked,
}: {
  product: Product;
  value: Config;
  onChange: (c: Config) => void;
  locked?: boolean;
}) {
  const id = useId(),
    tiers = [...p.pricing.tiers]
      .sort((a, b) => a.min - b.min)
      .filter((t) => t.min <= p.spec.quantity.max);
  return (
    <div>
      <label className="label" htmlFor={id}>
        Quantity
      </label>
      <input
        id={id}
        className="field tabular-nums"
        type="number"
        inputMode="numeric"
        min={p.spec.quantity.min}
        max={p.spec.quantity.max}
        disabled={locked}
        value={Number.isNaN(c.quantity) ? "" : c.quantity}
        onChange={(e) =>
          onChange({ ...c, quantity: e.target.value === "" ? NaN : Number(e.target.value) })
        }
      />
      {locked ? (
        <p className="mt-1.5 text-sm text-muted">Set by your data file: one per row.</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {tiers.map((t) => (
            <button
              key={t.min}
              type="button"
              className={`link py-1 ${c.quantity >= t.min ? "font-semibold text-good" : "text-muted"}`}
              onClick={() => onChange({ ...c, quantity: t.min })}
            >
              {t.min}+ saves {t.percent}%
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function PriceBox({
  product: p,
  config: c,
  children,
}: {
  product: Product;
  config: Config;
  children?: React.ReactNode;
}) {
  const errors = validateConfig(p.spec, c);
  if (errors.length)
    return (
      <div role="alert" className="border-l-4 border-danger bg-white p-4">
        <p className="font-semibold">This cannot be priced yet</p>
        <ul className="text-sm">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      </div>
    );
  const x = priceFor(p.spec, p.pricing, c);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1" aria-live="polite">
        <p>
          <span
            key={x.total}
            className="block font-head text-4xl font-bold tracking-tight tabular-nums"
          >
            {money(x.total)}
          </span>
          <span className="text-sm text-muted">including {money(x.vat)} VAT and UK delivery</span>
        </p>
        <p className="ml-auto text-right">
          <strong className="tabular-nums">{unitMoney(x.unitGross)}</strong> each
          {x.discountPercent > 0 && (
            <span className="block text-sm font-semibold text-good">
              {x.discountPercent}% volume discount applied
            </span>
          )}
        </p>
      </div>
      {x.nextTier && x.nextTier.min <= p.spec.quantity.max && (
        <p className="mt-2 text-sm">
          Order {x.nextTier.min} or more to save {x.nextTier.percent}%.
        </p>
      )}
      {children}
    </div>
  );
}
/** The chosen size, drawn in proportion with its dimensions. */
export function SizeDrawing({
  product: p,
  config: c,
  sample,
}: {
  product: Product;
  config: Config;
  sample?: Sample;
}) {
  const w = c.widthMm > 0 ? c.widthMm : 1,
    h = c.heightMm > 0 ? c.heightMm : 1,
    k = Math.max(w, h),
    pad = k * 0.13,
    f = k * 0.045,
    bare = p.spec.materials.find((m) => m.id === c.material)?.swatch ?? "#ffffff";
  const same =
    sample &&
    Math.abs(sample.config.widthMm / sample.config.heightMm / (w / h) - 1) < 0.02 &&
    sample.config.shape === c.shape;
  const r = c.shape === "rounded" ? p.print.cornerMm : 0;
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`}
      className="h-full max-h-[420px] w-full"
      role="img"
      aria-label={`${c.widthMm} by ${c.heightMm} millimetres, ${SHAPE_NAME[c.shape].toLowerCase()}`}
    >
      {c.shape === "ellipse" ? (
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={w / 2}
          ry={h / 2}
          fill={bare}
          stroke="var(--color-ink)"
          strokeWidth={k / 500}
        />
      ) : (
        <rect
          width={w}
          height={h}
          rx={r}
          fill={bare}
          stroke="var(--color-ink)"
          strokeWidth={k / 500}
        />
      )}
      {sample && (
        <image
          href={`/api/v1/templates/${sample.id}/image`}
          x={same ? 0 : w * 0.14}
          y={same ? 0 : h * 0.14}
          width={same ? w : w * 0.72}
          height={same ? h : h * 0.72}
        />
      )}
      <g stroke="var(--color-muted)" strokeWidth={k / 500}>
        <path
          d={`M0 ${-pad * 0.35}H${w}M0 ${-pad * 0.5}v${pad * 0.3}M${w} ${-pad * 0.5}v${pad * 0.3}M${-pad * 0.35} 0V${h}M${-pad * 0.5} 0h${pad * 0.3}M${-pad * 0.5} ${h}h${pad * 0.3}`}
        />
      </g>
      <g fontSize={f} fill="var(--color-ink)" textAnchor="middle" fontWeight="600">
        <text x={w / 2} y={-pad * 0.55}>
          {c.widthMm || "?"} mm
        </text>
        <text transform={`translate(${-pad * 0.55} ${h / 2}) rotate(-90)`}>
          {c.heightMm || "?"} mm
        </text>
      </g>
    </svg>
  );
}

/** The instant calculator. With several products it includes a product picker. */
export function Calculator({
  products,
  samples,
  initial,
}: {
  products: Product[];
  samples: Sample[];
  initial?: string;
}) {
  const [slug, setSlug] = useState(initial ?? products[0].slug),
    p = products.find((x) => x.slug === slug)!;
  const [c, setC] = useState(() => defaultConfig(p.spec)),
    id = useId(),
    many = products.length > 1,
    bad = validateConfig(p.spec, c).length > 0;
  return (
    <div className="panel grid overflow-hidden lg:grid-cols-[1fr_1.05fr]">
      <div className="grid min-h-64 place-items-center border-b border-line bg-tint p-4 lg:border-b-0 lg:border-r">
        <SizeDrawing product={p} config={c} sample={samples.find((s) => s.productId === p.id)} />
      </div>
      <div className="grid gap-6 p-5 sm:p-7">
        {many && (
          <div>
            <label className="label" htmlFor={id}>
              What are you printing?
            </label>
            <select
              id={id}
              className="field font-semibold"
              value={slug}
              onChange={(e) => {
                const n = products.find((x) => x.slug === e.target.value)!;
                setSlug(n.slug);
                setC(defaultConfig(n.spec));
              }}
            >
              {products.map((x) => (
                <option key={x.slug} value={x.slug}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <ConfigFields product={p} value={c} onChange={setC} />
        <div className="border-t border-line pt-5">
          <PriceBox product={p} config={c}>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                className={`btn btn-primary flex-1 ${bad ? "pointer-events-none opacity-50" : ""}`}
                href={studioUrl(p.slug, c)}
              >
                Design it now
              </Link>
              <Link className="btn flex-1" href={studioUrl(p.slug, c, { mode: "upload" })}>
                Upload artwork
              </Link>
            </div>
          </PriceBox>
        </div>
      </div>
    </div>
  );
}

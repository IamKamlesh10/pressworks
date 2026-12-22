"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { defaultConfig, priceFor, validateConfig, money } from "@/core/orders/pricing";
import {
  pricingSchema,
  printSchema,
  SHAPES,
  specSchema,
  type Product,
  type ProductOption,
} from "@/core/types";
import { api } from "@/lib/api-client";
import { SHAPE_NAME } from "@/components/studio/configurator";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function ProductEditor({ product, divisionId }: { product: Product; divisionId?: string }) {
  const router = useRouter(),
    [p, setP] = useState(product),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null),
    isNew = !!divisionId;
  const spec = (o: Partial<Product["spec"]>) => setP((x) => ({ ...x, spec: { ...x.spec, ...o } })),
    pricing = (o: Partial<Product["pricing"]>) =>
      setP((x) => ({ ...x, pricing: { ...x.pricing, ...o } })),
    print = (o: Partial<Product["print"]>) => setP((x) => ({ ...x, print: { ...x.print, ...o } }));
  const Num = (label: string, value: number, on: (n: number) => void, step = 1) => (
    <label className="text-sm font-semibold">
      {label}
      <input
        type="number"
        min={0}
        step={step}
        className="field mt-1 font-normal tabular-nums"
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) => on(e.target.value === "" ? NaN : Number(e.target.value))}
      />
    </label>
  );
  const list = (key: "materials" | "finishes", title: string) => (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-head text-lg font-bold">{title}</legend>
      {p.spec[key].map((o, i) => {
        const up = (v: Partial<ProductOption>) =>
          spec({ [key]: p.spec[key].map((x, j) => (j === i ? { ...x, ...v } : x)) });
        return (
          <div key={i} className="grid grid-cols-[1fr_5.5rem_6rem_auto] items-end gap-2">
            <label className="text-sm">
              Name
              <input
                className="field"
                value={o.label}
                onChange={(e) =>
                  up({
                    label: e.target.value,
                    ...(product.spec[key].some((x) => x.id === o.id)
                      ? {}
                      : { id: slugify(e.target.value) || `option-${i}` }),
                  })
                }
              />
            </label>
            <label className="text-sm">
              Area ×
              <input
                type="number"
                step={0.01}
                min={0.01}
                className="field"
                value={o.multiplier}
                onChange={(e) => up({ multiplier: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              + pence
              <input
                type="number"
                min={0}
                className="field"
                value={o.addPence}
                onChange={(e) => up({ addPence: Number(e.target.value) })}
              />
            </label>
            <button
              type="button"
              className="btn px-3"
              aria-label={`Remove ${o.label}`}
              disabled={p.spec[key].length < 2}
              onClick={() => spec({ [key]: p.spec[key].filter((_, j) => j !== i) })}
            >
              ×
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="link justify-self-start text-sm"
        onClick={() =>
          spec({
            [key]: [
              ...p.spec[key],
              { id: `option-${Date.now()}`, label: "New option", multiplier: 1, addPence: 0 },
            ],
          })
        }
      >
        Add an option
      </button>
    </fieldset>
  );
  const cfg = defaultConfig(p.spec),
    errors = validateConfig(p.spec, cfg),
    x = priceFor(p.spec, p.pricing, cfg);
  const save = async () => {
    setMsg(null);
    const all = [
      specSchema.safeParse(p.spec),
      pricingSchema.safeParse(p.pricing),
      printSchema.safeParse(p.print),
    ].find((r) => !r.success);
    if (all && !all.success)
      return setMsg({
        ok: false,
        text: `Check ${all.error.issues[0].path.join(" ")}: ${all.error.issues[0].message}`,
      });
    if (errors.length)
      return setMsg({ ok: false, text: `The first preset size cannot be ordered: ${errors[0]}` });
    if (
      new Set(p.spec.materials.map((m) => m.id)).size < p.spec.materials.length ||
      new Set(p.spec.finishes.map((m) => m.id)).size < p.spec.finishes.length
    )
      return setMsg({ ok: false, text: "Two options have the same name." });
    setBusy(true);
    try {
      if (isNew) {
        const r = await api<{ id: string }>("/admin/products", {
          divisionId,
          slug: slugify(p.name),
          name: p.name,
          summary: p.summary,
          spec: p.spec,
          pricing: p.pricing,
          print: p.print,
        });
        router.push(`/admin/products/${r.id}`);
      } else {
        await api(
          `/admin/products/${p.id}`,
          { name: p.name, summary: p.summary, spec: p.spec, pricing: p.pricing, print: p.print },
          "PATCH",
        );
        setMsg({ ok: true, text: "Saved. Orders already placed keep their original settings." });
        router.refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
      <div className="panel grid gap-8 p-6">
        <div className="grid gap-4">
          <label className="text-sm font-semibold">
            Name
            <input
              className="field mt-1 font-normal"
              value={p.name}
              onChange={(e) => setP({ ...p, name: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            Summary
            <textarea
              className="field mt-1 font-normal"
              rows={2}
              value={p.summary}
              onChange={(e) => setP({ ...p, summary: e.target.value })}
            />
          </label>
        </div>
        <fieldset>
          <legend className="mb-2 font-head text-lg font-bold">Sizes in mm</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Num("Longest, min", p.spec.longMm.min, (n) =>
              spec({ longMm: { ...p.spec.longMm, min: n } }),
            )}
            {Num("Longest, max", p.spec.longMm.max, (n) =>
              spec({ longMm: { ...p.spec.longMm, max: n } }),
            )}
            {Num("Shortest, min", p.spec.shortMm.min, (n) =>
              spec({ shortMm: { ...p.spec.shortMm, min: n } }),
            )}
            {Num("Shortest, max", p.spec.shortMm.max, (n) =>
              spec({ shortMm: { ...p.spec.shortMm, max: n } }),
            )}
          </div>
          <div className="mt-4 grid gap-2">
            {p.spec.presets.map((s, i) => {
              const up = (v: Partial<typeof s>) =>
                spec({ presets: p.spec.presets.map((y, j) => (j === i ? { ...y, ...v } : y)) });
              return (
                <div key={i} className="grid grid-cols-[1fr_5rem_5rem_auto] items-end gap-2">
                  <label className="text-sm">
                    Preset
                    <input
                      className="field"
                      value={s.label}
                      onChange={(e) => up({ label: e.target.value })}
                    />
                  </label>
                  <label className="text-sm">
                    Width
                    <input
                      type="number"
                      className="field"
                      value={s.w}
                      onChange={(e) => up({ w: Number(e.target.value) })}
                    />
                  </label>
                  <label className="text-sm">
                    Height
                    <input
                      type="number"
                      className="field"
                      value={s.h}
                      onChange={(e) => up({ h: Number(e.target.value) })}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn px-3"
                    aria-label={`Remove ${s.label}`}
                    disabled={p.spec.presets.length < 2}
                    onClick={() => spec({ presets: p.spec.presets.filter((_, j) => j !== i) })}
                  >
                    ×
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="link justify-self-start text-sm"
              onClick={() =>
                spec({
                  presets: [
                    ...p.spec.presets,
                    { label: "New size", w: p.spec.longMm.min, h: p.spec.shortMm.min },
                  ],
                })
              }
            >
              Add a preset
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-5">
            {SHAPES.map((s) => (
              <label key={s} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-5 accent-accent"
                  checked={p.spec.shapes.includes(s)}
                  onChange={(e) =>
                    spec({
                      shapes: e.target.checked
                        ? [...p.spec.shapes, s]
                        : p.spec.shapes.filter((y) => y !== s),
                    })
                  }
                />
                {SHAPE_NAME[s]}
              </label>
            ))}
          </div>
        </fieldset>
        {list("materials", "Materials")}
        {list("finishes", "Finishes")}
        <fieldset>
          <legend className="mb-2 font-head text-lg font-bold">Pricing in pence, before VAT</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Num("Job setup", p.pricing.setupPence, (n) => pricing({ setupPence: n }))}
            {Num("Per unit", p.pricing.basePence, (n) => pricing({ basePence: n }), 0.1)}
            {Num(
              "Per cm²",
              p.pricing.areaPencePerCm2,
              (n) => pricing({ areaPencePerCm2: n }),
              0.001,
            )}
            {Num(
              "Per data row",
              p.pricing.variableDataPence,
              (n) => pricing({ variableDataPence: n }),
              0.1,
            )}
            {Num("Quantity, min", p.spec.quantity.min, (n) =>
              spec({ quantity: { ...p.spec.quantity, min: n } }),
            )}
            {Num("Quantity, max", p.spec.quantity.max, (n) =>
              spec({ quantity: { ...p.spec.quantity, max: n } }),
            )}
            {Num("Quantity shown first", p.spec.quantity.default, (n) =>
              spec({ quantity: { ...p.spec.quantity, default: n } }),
            )}
          </div>
          <div className="mt-4 grid max-w-sm gap-2">
            {p.pricing.tiers.map((t, i) => {
              const up = (v: Partial<typeof t>) =>
                pricing({ tiers: p.pricing.tiers.map((y, j) => (j === i ? { ...y, ...v } : y)) });
              return (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <label className="text-sm">
                    From quantity
                    <input
                      type="number"
                      className="field"
                      value={t.min}
                      onChange={(e) => up({ min: Number(e.target.value) })}
                    />
                  </label>
                  <label className="text-sm">
                    Discount %
                    <input
                      type="number"
                      className="field"
                      value={t.percent}
                      onChange={(e) => up({ percent: Number(e.target.value) })}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn px-3"
                    aria-label={`Remove discount from ${t.min}`}
                    onClick={() => pricing({ tiers: p.pricing.tiers.filter((_, j) => j !== i) })}
                  >
                    ×
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="link justify-self-start text-sm"
              onClick={() => pricing({ tiers: [...p.pricing.tiers, { min: 100, percent: 10 }] })}
            >
              Add a volume discount
            </button>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-head text-lg font-bold">Print settings</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Num("Bleed (mm)", p.print.bleedMm, (n) => print({ bleedMm: n }), 0.5)}
            {Num("Safe margin (mm)", p.print.safeMm, (n) => print({ safeMm: n }), 0.5)}
            {Num("Resolution (dpi)", p.print.dpi, (n) => print({ dpi: n }))}
            {Num("Corner radius (mm)", p.print.cornerMm, (n) => print({ cornerMm: n }))}
          </div>
          <div className="mt-4 flex flex-wrap gap-5">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={!!p.print.palette}
                onChange={(e) =>
                  print({
                    palette: e.target.checked ? ["#000000"] : null,
                    background: !e.target.checked,
                  })
                }
              />
              Single colour only
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={p.spec.variableData}
                onChange={(e) => spec({ variableData: e.target.checked })}
              />
              Accept a CSV data file
            </label>
          </div>
        </fieldset>
      </div>
      <aside className="panel grid gap-3 p-5 lg:sticky lg:top-4">
        <p className="text-sm text-muted">Price of the first preset</p>
        <p className="font-head text-3xl font-bold">
          {errors.length || Number.isNaN(x.total) ? "Not available" : money(x.total)}
        </p>
        <p className="text-sm">
          {cfg.quantity} at {cfg.widthMm} × {cfg.heightMm} mm, including VAT
        </p>
        <button className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? "Saving…" : isNew ? "Create product" : "Save changes"}
        </button>
        {isNew && (
          <p className="text-sm text-muted">New products stay hidden until you put them on sale.</p>
        )}
        {msg && (
          <p
            role={msg.ok ? "status" : "alert"}
            className={`font-semibold ${msg.ok ? "text-good" : "text-accent-dark"}`}
          >
            {msg.text}
          </p>
        )}
      </aside>
    </div>
  );
}
export function NewDivision() {
  const router = useRouter(),
    [msg, setMsg] = useState("");
  return (
    <details className="panel p-5">
      <summary className="font-semibold">Add a division</summary>
      <form
        className="mt-4 grid max-w-lg gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = Object.fromEntries(new FormData(form)) as Record<string, string>;
          setMsg("");
          try {
            await api("/admin/divisions", {
              name: f.name,
              slug: slugify(f.name),
              summary: f.summary,
            });
            form.reset();
            router.refresh();
          } catch (x) {
            setMsg((x as Error).message);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="dn">
            Name
          </label>
          <input id="dn" name="name" className="field" required maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="ds">
            Summary
          </label>
          <input id="ds" name="summary" className="field" maxLength={200} />
        </div>
        {msg && (
          <p role="alert" className="font-semibold text-accent-dark">
            {msg}
          </p>
        )}
        <button className="btn btn-primary justify-self-start">Add division</button>
      </form>
    </details>
  );
}

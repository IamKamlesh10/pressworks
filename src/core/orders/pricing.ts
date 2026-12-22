/** The pricing engine. The browser runs it for instant prices; the server re-runs it and is the only one trusted. */
import type { Config, ProductPricing, ProductSpec } from "@/core/types";

export const VAT_RATE = 0.2;

export interface Price {
  /** Net price of one unit before discount, in fractional pence. */
  unitNet: number;
  discountPercent: number;
  setupNet: number;
  discountNet: number;
  net: number;
  vat: number;
  total: number;
  /** VAT-inclusive total divided across the units, in fractional pence. */
  unitGross: number;
  nextTier: { min: number; percent: number } | null;
}

export function tierFor(pricing: ProductPricing, quantity: number) {
  const sorted = [...pricing.tiers].sort((a, b) => a.min - b.min);
  return {
    current: sorted.filter((t) => quantity >= t.min).at(-1) ?? null,
    next: sorted.find((t) => quantity < t.min) ?? null,
  };
}

/** Returns a customer-readable problem for each invalid choice; an empty list means producible. */
export function validateConfig(spec: ProductSpec, c: Config): string[] {
  const errors: string[] = [];
  const long = Math.max(c.widthMm, c.heightMm);
  const short = Math.min(c.widthMm, c.heightMm);
  if (!Number.isFinite(long) || !Number.isFinite(short)) return ["Enter a width and height."];
  if (long < spec.longMm.min || long > spec.longMm.max)
    errors.push(`The longer side must be between ${spec.longMm.min} and ${spec.longMm.max} mm.`);
  if (short < spec.shortMm.min || short > spec.shortMm.max)
    errors.push(`The shorter side must be between ${spec.shortMm.min} and ${spec.shortMm.max} mm.`);
  for (const v of [c.widthMm, c.heightMm]) {
    const steps = v / spec.stepMm;
    if (Math.abs(steps - Math.round(steps)) > 1e-6) {
      errors.push(`Sizes go up in steps of ${spec.stepMm} mm.`);
      break;
    }
  }
  if (!spec.shapes.includes(c.shape)) errors.push("That shape is not available for this product.");
  if (!spec.materials.some((m) => m.id === c.material)) errors.push("Choose a material.");
  if (!spec.finishes.some((f) => f.id === c.finish)) errors.push("Choose a finish.");
  if (
    !Number.isInteger(c.quantity) ||
    c.quantity < spec.quantity.min ||
    c.quantity > spec.quantity.max
  )
    errors.push(
      `Quantity must be a whole number from ${spec.quantity.min} to ${spec.quantity.max}.`,
    );
  if (c.variableData && !spec.variableData) errors.push("This product does not take a data file.");
  return errors;
}

export function priceFor(spec: ProductSpec, pricing: ProductPricing, c: Config): Price {
  const material = spec.materials.find((m) => m.id === c.material) ?? spec.materials[0];
  const finish = spec.finishes.find((f) => f.id === c.finish) ?? spec.finishes[0];
  const areaCm2 = (c.widthMm * c.heightMm) / 100;
  const unitNet =
    pricing.basePence +
    areaCm2 * pricing.areaPencePerCm2 * material.multiplier * finish.multiplier +
    material.addPence +
    finish.addPence +
    (c.variableData ? pricing.variableDataPence : 0);
  const { current, next } = tierFor(pricing, c.quantity);
  const discountPercent = current?.percent ?? 0;
  // Round once per line, never per unit: rounding a 7.4p sticker 1,000 times would be £4 out.
  const goods = Math.round(unitNet * c.quantity);
  const discountNet = Math.round((unitNet * c.quantity * discountPercent) / 100);
  const net = goods - discountNet + pricing.setupPence;
  const vat = Math.round(net * VAT_RATE);
  const total = net + vat;
  return {
    unitNet,
    discountPercent,
    setupNet: pricing.setupPence,
    discountNet,
    net,
    vat,
    total,
    unitGross: total / c.quantity,
    nextTier: next,
  };
}

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
export const money = (p: number) => gbp.format(p / 100);
/** Small unit prices read better as pence: 23.4p rather than £0.23. */
export const unitMoney = (p: number) => (p < 100 ? `${p.toFixed(1)}p` : money(p));

export function defaultConfig(spec: ProductSpec): Config {
  return {
    widthMm: spec.presets[0].w,
    heightMm: spec.presets[0].h,
    shape: spec.shapes[0],
    material: spec.materials[0].id,
    finish: spec.finishes[0].id,
    quantity: spec.quantity.default,
    variableData: false,
  };
}

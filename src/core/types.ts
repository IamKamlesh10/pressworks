/**
 * Domain vocabulary shared by browser, server and (later) a mobile client.
 * Every length is in millimetres and every amount is in integer pence.
 */
import { z } from "zod";

const pence = z.number().min(0);
export const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour");
export const SHAPES = ["rect", "rounded", "ellipse"] as const;
export type Shape = (typeof SHAPES)[number];
export const FONT_IDS = ["jost", "jost-bold", "bebas", "archivo", "serif", "mono"] as const;
export type FontId = (typeof FONT_IDS)[number];

const option = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  /** Multiplies the area-driven part of the price. */
  multiplier: z.number().positive().default(1),
  /** Flat addition per unit, in pence. */
  addPence: pence.default(0),
  /** Colour of the bare material, for previews only. */
  swatch: hex.optional(),
});
export type ProductOption = z.infer<typeof option>;

/** What the customer may choose. One product models every size; there is no SKU per dimension. */
export const specSchema = z.object({
  longMm: z.object({ min: z.number().positive(), max: z.number().positive() }),
  shortMm: z.object({ min: z.number().positive(), max: z.number().positive() }),
  stepMm: z.number().positive().default(1),
  presets: z
    .array(z.object({ label: z.string(), w: z.number().positive(), h: z.number().positive() }))
    .min(1),
  shapes: z.array(z.enum(SHAPES)).min(1),
  materials: z.array(option).min(1),
  finishes: z.array(option).min(1),
  quantity: z.object({
    min: z.number().int().positive(),
    max: z.number().int().positive(),
    default: z.number().int().positive(),
  }),
  /** Accepts a CSV: one artwork file is produced per row. */
  variableData: z.boolean().default(false),
});
export type ProductSpec = z.infer<typeof specSchema>;

export const pricingSchema = z.object({
  /** Charged once per job. */
  setupPence: pence,
  /** Charged per unit whatever the size. */
  basePence: pence,
  /** Charged per cm² of trim area, times the material multiplier. */
  areaPencePerCm2: pence,
  variableDataPence: pence.default(0),
  /** Percent off per-unit charges, from `min` units upwards. */
  tiers: z.array(
    z.object({ min: z.number().int().positive(), percent: z.number().min(0).max(90) }),
  ),
});
export type ProductPricing = z.infer<typeof pricingSchema>;

export const printSchema = z.object({
  bleedMm: z.number().min(0),
  /** Distance inside the trim edge that artwork must keep clear of. */
  safeMm: z.number().min(0),
  dpi: z.number().int().min(100).max(1200),
  cornerMm: z.number().min(0).default(0),
  /** Drilled holes, measured in from each corner. */
  holes: z.object({ insetMm: z.number(), radiusMm: z.number() }).nullable().default(null),
  /** When set, artwork may only use these colours (single-ink stamps, engraving). */
  palette: z.array(hex).nullable().default(null),
  background: z.boolean().default(true),
});
export type ProductPrint = z.infer<typeof printSchema>;

export interface Product {
  id: string;
  slug: string;
  name: string;
  summary: string;
  divisionId: string;
  spec: ProductSpec;
  pricing: ProductPricing;
  print: ProductPrint;
  active: boolean;
}

export const configSchema = z.object({
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  shape: z.enum(SHAPES),
  material: z.string(),
  finish: z.string(),
  quantity: z.number().int().positive(),
  variableData: z.boolean().default(false),
});
export type Config = z.infer<typeof configSchema>;

const box = {
  id: z.string().min(1).max(40),
  /** Centre of the element, from the top-left of the trim. */
  cx: z.number().finite(),
  cy: z.number().finite(),
  w: z.number().positive().max(5000),
  h: z.number().positive().max(5000),
  rotation: z.number().finite().default(0),
};
export const textElement = z.object({
  ...box,
  type: z.literal("text"),
  text: z.string().max(400),
  font: z.enum(FONT_IDS),
  color: hex,
  align: z.enum(["left", "center", "right"]).default("center"),
  /** Largest and smallest point size the fitter may use. */
  maxPt: z.number().min(3).max(2000),
  minPt: z.number().min(3).max(2000),
  /** Preferred and tightest tracking, in em. */
  tracking: z.number().min(-0.2).max(1).default(0),
  minTracking: z.number().min(-0.2).max(1).default(-0.04),
});
export const shapeElement = z.object({
  ...box,
  type: z.literal("shape"),
  shape: z.enum(["rect", "ellipse"]),
  color: hex,
});
export const imageElement = z.object({ ...box, type: z.literal("image"), assetId: z.uuid() });
export const elementSchema = z.discriminatedUnion("type", [
  textElement,
  shapeElement,
  imageElement,
]);
export type TextElement = z.infer<typeof textElement>;
export type ShapeElement = z.infer<typeof shapeElement>;
export type ImageElement = z.infer<typeof imageElement>;
export type Element = z.infer<typeof elementSchema>;

export const designSchema = z.object({
  background: hex.nullable(),
  elements: z.array(elementSchema).max(60),
  /** Finished artwork supplied instead of an in-browser design. */
  upload: z
    .object({ assetId: z.uuid(), name: z.string().max(200) })
    .nullable()
    .default(null),
});
export type Design = z.infer<typeof designSchema>;

export type Row = Record<string, string>;

export const STAGES = ["quote", "order", "artwork", "proof", "production", "completed"] as const;
export type Stage = (typeof STAGES)[number];

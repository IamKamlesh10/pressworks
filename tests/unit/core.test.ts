import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/core/orders/csv";
import { loadFonts } from "@/core/design/fonts";
import { constrain, corners, isInside, type Area } from "@/core/design/geometry";
import { orderDir, outputName, rowOutput } from "@/core/orders/naming";
import { defaultConfig, priceFor, validateConfig } from "@/core/orders/pricing";
import { buildScene, fitText, MM_PER_PT, placeholders, resizeDesign } from "@/core/design/scene";
import { effectiveDpi } from "@/core/design/score";
import {
  designSchema,
  pricingSchema,
  printSchema,
  specSchema,
  type Element,
  type TextElement,
} from "@/core/types";

const spec = specSchema.parse({
  longMm: { min: 50, max: 300 },
  shortMm: { min: 20, max: 200 },
  presets: [{ label: "A", w: 100, h: 50 }],
  shapes: ["rect", "ellipse"],
  materials: [
    { id: "std", label: "Std" },
    { id: "lux", label: "Lux", multiplier: 2, addPence: 5 },
  ],
  finishes: [{ id: "none", label: "None" }],
  quantity: { min: 1, max: 5000, default: 10 },
});
const pricing = pricingSchema.parse({
  setupPence: 500,
  basePence: 10,
  areaPencePerCm2: 0.5,
  tiers: [
    { min: 100, percent: 10 },
    { min: 500, percent: 20 },
  ],
});
const print = printSchema.parse({ bleedMm: 3, safeMm: 5, dpi: 300 });
const cfg = (o = {}) => ({ ...defaultConfig(spec), ...o });
const fonts = await loadFonts(async (f) => {
  const b = readFileSync(`public/fonts/${f}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
});
const text = (o: Partial<TextElement> = {}): TextElement => ({
  id: "a",
  type: "text",
  text: "101",
  cx: 50,
  cy: 25,
  w: 80,
  h: 30,
  rotation: 0,
  font: "archivo",
  color: "#000000",
  align: "center",
  maxPt: 200,
  minPt: 8,
  tracking: 0,
  minTracking: -0.04,
  ...o,
});
const design = (...elements: Element[]) => designSchema.parse({ background: null, elements });

describe("pricing", () => {
  it("prices by area, material and quantity with VAT on top", () => {
    // 50 cm² × 0.5p + 10p = 35p × 10 + £5 setup = £8.50 net
    expect(priceFor(spec, pricing, cfg())).toMatchObject({
      unitNet: 35,
      net: 850,
      vat: 170,
      total: 1020,
      discountPercent: 0,
      nextTier: { min: 100 },
    });
    expect(priceFor(spec, pricing, cfg({ material: "lux" })).unitNet).toBe(65);
  });
  it("applies the discount from exactly the floor quantity", () => {
    expect(priceFor(spec, pricing, cfg({ quantity: 99 })).discountPercent).toBe(0);
    expect(priceFor(spec, pricing, cfg({ quantity: 100 }))).toMatchObject({
      discountPercent: 10,
      discountNet: 350,
      net: 3650,
    });
    expect(priceFor(spec, pricing, cfg({ quantity: 500 }))).toMatchObject({
      discountPercent: 20,
      nextTier: null,
    });
  });
  it("is the same price in either orientation", () =>
    expect(priceFor(spec, pricing, cfg({ widthMm: 50, heightMm: 100 })).total).toBe(1020));
  it("rejects what cannot be made", () => {
    expect(validateConfig(spec, cfg())).toEqual([]);
    for (const bad of [
      { widthMm: 301 },
      { heightMm: 10 },
      { widthMm: 100.5 },
      { quantity: 0 },
      { quantity: 1.5 },
      { material: "x" },
      { shape: "rounded" },
      { widthMm: NaN },
      { variableData: true },
    ])
      expect(validateConfig(spec, cfg(bad)).length, JSON.stringify(bad)).toBeGreaterThan(0);
  });
});

describe("print area", () => {
  const rect: Area = { w: 100, h: 50, shape: "rect", safeMm: 5 },
    round: Area = { ...rect, h: 100, shape: "ellipse" };
  it("always returns a legal element, wherever it is dragged, sized or turned", () => {
    let seed = 7;
    const r = (a: number, b: number) => {
      seed = (seed * 16807) % 2147483647;
      return a + (seed / 2147483647) * (b - a);
    };
    for (const area of [rect, round])
      for (let i = 0; i < 3000; i++) {
        const e = constrain(
          { cx: r(-200, 300), cy: r(-200, 300), w: r(1, 250), h: r(1, 250), rotation: r(0, 360) },
          area,
        );
        expect(isInside(e, area)).toBe(true);
      }
  });
  it("leaves legal elements alone and slides along an edge", () => {
    const e = { cx: 50, cy: 25, w: 20, h: 10, rotation: 0 };
    expect(constrain(e, rect)).toBe(e);
    expect(constrain({ ...e, cx: 200 }, rect)).toMatchObject({ cx: 85, cy: 25, w: 20, h: 10 });
  });
  it("accounts for rotation", () => {
    expect(isInside({ cx: 50, cy: 25, w: 60, h: 10, rotation: 0 }, rect)).toBe(true);
    expect(isInside({ cx: 50, cy: 25, w: 60, h: 10, rotation: 90 }, rect)).toBe(false);
    expect(corners({ cx: 0, cy: 0, w: 2, h: 2, rotation: 90 })[0].x).toBeCloseTo(1);
  });
});

describe("text fitting", () => {
  it("keeps full size when there is room", () =>
    expect(fitText(fonts, text({ maxPt: 40 }), "101")).toMatchObject({
      pt: 40,
      tracking: 0,
      overflow: false,
    }));
  it("tightens tracking before shrinking, then shrinks, then reports overflow", () => {
    const wide = fitText(fonts, text({ maxPt: 40, w: 1000 }), "HOLLOWAY"),
      em = 40 * MM_PER_PT,
      full = wide.lines[0].advance * em;
    const a = fitText(fonts, text({ maxPt: 40, w: full * 0.98 }), "HOLLOWAY");
    expect(a.pt).toBe(40);
    expect(a.tracking).toBeLessThan(0);
    const b = fitText(fonts, text({ maxPt: 40, w: full * 0.5 }), "HOLLOWAY");
    expect(b.tracking).toBe(-0.04);
    expect(b.pt).toBeLessThan(40);
    expect(b.overflow).toBe(false);
    expect(fitText(fonts, text({ maxPt: 40, minPt: 30, w: full * 0.5 }), "HOLLOWAY").overflow).toBe(
      true,
    );
  });
  it("draws every outline inside its box for any name length", () => {
    for (const t of [
      "1",
      "88888",
      "Anne-Marie Featherstonehaugh-Smythe",
      "Łukasz Żółć",
      "gypsy\nQueen",
    ]) {
      const e = text({ font: "jost-bold", minPt: 3 }),
        s = buildScene(fonts, design(e), cfg(), { print });
      expect(s.issues, t).toEqual([]);
      const pts = s.nodes
        .flatMap((n) => (n.kind === "path" ? n.cmds : []))
        .filter((c) => c.t !== "Z") as { x: number; y: number }[];
      expect(Math.min(...pts.map((p) => p.x)), t).toBeGreaterThan(e.cx - e.w / 2 - 1);
      expect(Math.max(...pts.map((p) => p.x)), t).toBeLessThan(e.cx + e.w / 2 + 1);
      expect(Math.min(...pts.map((p) => p.y)), t).toBeGreaterThan(e.cy - e.h / 2 - 0.05);
      expect(Math.max(...pts.map((p) => p.y)), t).toBeLessThan(e.cy + e.h / 2 + 0.05);
    }
  });
  it("reports letters the font cannot print", () =>
    expect(buildScene(fonts, design(text({ text: "अ" })), cfg(), { print }).issues[0].code).toBe(
      "glyph",
    ));
});

describe("scene checks", () => {
  it("flags artwork outside the area, illegal colours and backgrounds", () => {
    const codes = (d: ReturnType<typeof design>, p = print) =>
      buildScene(fonts, d, cfg(), { print: p }).issues.map((i) => i.code);
    expect(codes(design(text({ cx: 5 })))).toContain("outside");
    const mono = { ...print, palette: ["#000000"], background: false };
    expect(codes(design(text({ color: "#ff0000" })), mono)).toEqual(["colour"]);
    expect(codes({ ...design(text()), background: "#000000" }, mono)).toEqual(["background"]);
    expect(codes(design())).toEqual(["empty"]);
  });
  it("merges a row and finds placeholders", () => {
    const d = design(text({ text: "{{ Number }}" }));
    expect(placeholders(d)).toEqual(["number"]);
    const one = buildScene(fonts, d, cfg(), { print }, { number: "1" }).nodes[0],
      two = buildScene(fonts, d, cfg(), { print }, { number: "2" }).nodes[0];
    expect(one).not.toEqual(two);
  });
  it("refits a design to another size and stays legal", () => {
    const to: Area = { w: 60, h: 200, shape: "ellipse", safeMm: 5 },
      d = resizeDesign(design(text({ cx: 60 })), { w: 100, h: 50 }, to);
    expect(isInside(d.elements[0], to)).toBe(true);
  });
  it("measures real image resolution", () =>
    expect(effectiveDpi({ width: 300, height: 100 }, { w: 25.4, h: 25.4 })).toBe(300));
});

describe("csv and naming", () => {
  it("reads quoted values, a BOM and mixed-case headers", () =>
    expect(parseCsv('\uFEFFNumber,Name\r\n1,"Smith, J"\r\n\r\n', ["number", "name"])).toMatchObject(
      { errors: [], rows: [{ number: "1", name: "Smith, J" }] },
    ));
  it("explains missing columns, blanks, empties and excess", () => {
    expect(parseCsv("name\nA", ["number"]).errors[0]).toMatch(/Missing column: number/);
    expect(parseCsv('number\n1\n""\n3', ["number"]).rows.length).toBe(2);
    expect(parseCsv("number,name\n1,\n", ["number", "name"]).errors[0]).toMatch(/line 2/);
    expect(parseCsv("", ["number"]).errors.length).toBe(1);
    expect(parseCsv("number\n" + "1\n".repeat(501), ["number"]).errors[0]).toMatch(/501 rows/);
  });
  it("follows OrderID_ProductType_Date_Output and cannot escape its folder", () => {
    expect(
      outputName(
        "PW-1001",
        "race-bibs",
        new Date("2026-12-22T09:00:00Z"),
        rowOutput(0, "101"),
        "pdf",
      ),
    ).toBe("PW-1001_race-bibs_2026-12-22_row-0001-101.pdf");
    expect(rowOutput(1, "../../etc")).toBe("row-0002-etc");
    expect(orderDir("PW-1001", 2)).toBe("PW-1001/v2");
  });
});

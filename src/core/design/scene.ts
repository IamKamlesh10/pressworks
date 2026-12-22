/**
 * Turns a design into a flat list of drawing instructions in millimetres.
 *
 * The live preview, the proof image, the print PNG and the print PDF are all drawn
 * from this one list, with text already converted to outlines. That is what makes
 * "what is approved matches what is printed" true by construction.
 */
import type { Font, Glyph } from "opentype.js";
import type { FontSet } from "@/core/design/fonts";
import { constrain, isInside, rotate, type Area } from "@/core/design/geometry";
import type {
  Config,
  Design,
  Element,
  Product,
  ProductPrint,
  Row,
  TextElement,
} from "@/core/types";

export const MM_PER_PT = 25.4 / 72;

export type Cmd =
  | { t: "M" | "L"; x: number; y: number }
  | { t: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { t: "Z" };
export type Node =
  | { kind: "path"; cmds: Cmd[]; fill: string; elementId?: string }
  | {
      kind: "image";
      assetId: string;
      cx: number;
      cy: number;
      w: number;
      h: number;
      rotation: number;
      elementId?: string;
    };
export interface Scene {
  w: number;
  h: number;
  bleed: number;
  nodes: Node[];
  issues: Issue[];
}
export interface Issue {
  elementId?: string;
  code: "outside" | "overflow" | "glyph" | "colour" | "background" | "empty";
  message: string;
}

export const areaOf = (
  c: Pick<Config, "widthMm" | "heightMm" | "shape">,
  p: ProductPrint,
): Area => ({ w: c.widthMm, h: c.heightMm, shape: c.shape, safeMm: p.safeMm });

const TOKEN = /\{\{\s*([\w -]+?)\s*\}\}/g;
export const placeholders = (d: Design) => [
  ...new Set(
    d.elements.flatMap((e) =>
      e.type === "text" ? [...e.text.matchAll(TOKEN)].map((m) => m[1].toLowerCase()) : [],
    ),
  ),
];
export const mergeText = (text: string, row?: Row) =>
  row ? text.replace(TOKEN, (_, k: string) => row[k.toLowerCase()] ?? "") : text;

interface Shaped {
  glyphs: { glyph: Glyph; x: number; scale: number }[];
  advance: number;
  top: number;
  bottom: number;
  missing: string[];
}
/** Shapes one line at 1 em, without tracking. */
function shape(fonts: Font[], line: string): Shaped {
  const glyphs: Shaped["glyphs"] = [],
    missing: string[] = [];
  let x = 0,
    top = 0,
    bottom = 0,
    prev: { f: Font; g: Glyph } | null = null;
  for (const ch of line) {
    const font = fonts.find((f) => f.charToGlyphIndex(ch) > 0);
    if (!font) {
      missing.push(ch);
      continue;
    }
    const g = font.charToGlyph(ch),
      scale = 1 / font.unitsPerEm;
    if (prev && prev.f === font) x += font.getKerningValue(prev.g, g) * scale;
    glyphs.push({ glyph: g, x, scale });
    const b = g.getBoundingBox();
    top = Math.max(top, b.y2 * scale);
    bottom = Math.min(bottom, b.y1 * scale);
    x += (g.advanceWidth ?? 0) * scale;
    prev = { f: font, g };
  }
  return { glyphs, advance: x, top, bottom, missing };
}

export interface Fit {
  pt: number;
  tracking: number;
  overflow: boolean;
  missing: string[];
  lines: Shaped[];
}
const LINE = 1.12;

/** Per-placeholder fitting: full size first, then tighter tracking, then smaller type, never below the minimum. */
export function fitText(
  fonts: FontSet,
  e: Pick<TextElement, "font" | "maxPt" | "minPt" | "tracking" | "minTracking" | "w" | "h">,
  text: string,
): Fit {
  const lines = text.split("\n").map((l) => shape(fonts[e.font], l));
  const missing = [...new Set(lines.flatMap((l) => l.missing))];
  const heightEm = (lines[0]?.top ?? 0) + (lines.length - 1) * LINE - (lines.at(-1)?.bottom ?? 0);
  const minPt = Math.min(e.minPt, e.maxPt),
    minTracking = Math.min(e.minTracking, e.tracking);
  let pt = Math.min(e.maxPt, heightEm > 0 ? e.h / (heightEm * MM_PER_PT) : e.maxPt);
  const widthEm = (l: Shaped, t: number) => l.advance + t * Math.max(0, l.glyphs.length - 1);
  const widest = (t: number) => Math.max(0, ...lines.map((l) => widthEm(l, t)));
  let tracking = e.tracking;
  if (widest(tracking) * pt * MM_PER_PT > e.w) {
    // The tracking each line would need at this size; the tightest one governs.
    const room = e.w / (pt * MM_PER_PT);
    const need = Math.min(
      ...lines.map((l) =>
        l.glyphs.length > 1
          ? (room - l.advance) / (l.glyphs.length - 1)
          : l.advance > room
            ? -Infinity
            : Infinity,
      ),
    );
    tracking = Math.max(minTracking, Math.min(e.tracking, need));
    const w = widest(tracking);
    if (w * pt * MM_PER_PT > e.w) pt = e.w / (w * MM_PER_PT);
  }
  const overflow = pt < minPt - 1e-6;
  return { pt: Math.max(pt, minPt), tracking, overflow, missing, lines };
}

function textCmds(e: TextElement, fit: Fit): Cmd[] {
  const em = fit.pt * MM_PER_PT,
    out: Cmd[] = [];
  const first = fit.lines[0],
    last = fit.lines.at(-1)!;
  const blockH = (first.top + (fit.lines.length - 1) * LINE - last.bottom) * em;
  let baseline = e.cy - blockH / 2 + first.top * em;
  const c = { x: e.cx, y: e.cy };
  const r2 = (n: number) => Math.round(n * 1000) / 1000;
  for (const line of fit.lines) {
    const width = (line.advance + fit.tracking * Math.max(0, line.glyphs.length - 1)) * em;
    const left =
      e.align === "left"
        ? e.cx - e.w / 2
        : e.align === "right"
          ? e.cx + e.w / 2 - width
          : e.cx - width / 2;
    line.glyphs.forEach(({ glyph, x, scale }, i) => {
      const k = scale * em,
        ox = left + (x + fit.tracking * i) * em,
        oy = baseline;
      const at = (px: number, py: number) => {
        const p = rotate({ x: ox + px * k, y: oy - py * k }, c, e.rotation);
        return { x: r2(p.x), y: r2(p.y) };
      };
      let from = { x: 0, y: 0 };
      for (const cmd of glyph.path.commands) {
        if (cmd.type === "Z") {
          out.push({ t: "Z" });
          continue;
        }
        const p = at(cmd.x, cmd.y);
        if (cmd.type === "C") {
          const a = at(cmd.x1, cmd.y1),
            b = at(cmd.x2, cmd.y2);
          out.push({ t: "C", x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...p });
        } else if (cmd.type === "Q") {
          // Raised to the identical cubic: pdf-lib writes quadratics with an operator that bends them differently.
          const a = at(from.x + (2 / 3) * (cmd.x1 - from.x), from.y + (2 / 3) * (cmd.y1 - from.y)),
            b = at(cmd.x + (2 / 3) * (cmd.x1 - cmd.x), cmd.y + (2 / 3) * (cmd.y1 - cmd.y));
          out.push({ t: "C", x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...p });
        } else out.push({ t: cmd.type, ...p });
        from = { x: cmd.x, y: cmd.y };
      }
    });
    baseline += LINE * em;
  }
  return out;
}

/** Outline of a rectangle, rounded rectangle or ellipse centred on (cx, cy). */
export function outline(
  kind: "rect" | "rounded" | "ellipse",
  cx: number,
  cy: number,
  w: number,
  h: number,
  rotation = 0,
  radius = 0,
): Cmd[] {
  const K = 0.5522847498;
  const r =
    kind === "ellipse"
      ? { x: w / 2, y: h / 2 }
      : kind === "rounded"
        ? { x: Math.min(radius, w / 2, h / 2), y: Math.min(radius, w / 2, h / 2) }
        : { x: 0, y: 0 };
  const x0 = cx - w / 2,
    x1 = cx + w / 2,
    y0 = cy - h / 2,
    y1 = cy + h / 2,
    kx = r.x * (1 - K),
    ky = r.y * (1 - K),
    c = { x: cx, y: cy };
  const P = (x: number, y: number) => rotate({ x, y }, c, rotation);
  const C = (ax: number, ay: number, bx: number, by: number, x: number, y: number): Cmd => {
    const a = P(ax, ay),
      b = P(bx, by);
    return { t: "C", x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...P(x, y) };
  };
  if (!r.x)
    return [
      { t: "M", ...P(x0, y0) },
      { t: "L", ...P(x1, y0) },
      { t: "L", ...P(x1, y1) },
      { t: "L", ...P(x0, y1) },
      { t: "Z" },
    ];
  return [
    { t: "M", ...P(x0 + r.x, y0) },
    { t: "L", ...P(x1 - r.x, y0) },
    C(x1 - kx, y0, x1, y0 + ky, x1, y0 + r.y),
    { t: "L", ...P(x1, y1 - r.y) },
    C(x1, y1 - ky, x1 - kx, y1, x1 - r.x, y1),
    { t: "L", ...P(x0 + r.x, y1) },
    C(x0 + kx, y1, x0, y1 - ky, x0, y1 - r.y),
    { t: "L", ...P(x0, y0 + r.y) },
    C(x0, y0 + ky, x0 + kx, y0, x0 + r.x, y0),
    { t: "Z" },
  ];
}
export const pathData = (cmds: Cmd[]) =>
  cmds
    .map((c) =>
      c.t === "Z"
        ? "Z"
        : c.t === "C"
          ? `C${c.x1} ${c.y1} ${c.x2} ${c.y2} ${c.x} ${c.y}`
          : `${c.t}${c.x} ${c.y}`,
    )
    .join("");

type Printable = Pick<Product, "print">;

/** Builds the scene and reports everything that would make it unprintable. */
export function buildScene(
  fonts: FontSet,
  design: Design,
  config: Config,
  product: Printable,
  row?: Row,
): Scene {
  const { widthMm: w, heightMm: h } = config,
    { bleedMm: bleed, palette } = product.print;
  const nodes: Node[] = [],
    issues: Issue[] = [],
    area = areaOf(config, product.print);
  const legal = (c: string) => !palette || palette.some((p) => p.toLowerCase() === c.toLowerCase());
  if (design.upload) {
    // Uploaded artwork covers the trim plus bleed; prepareUpload() has already placed it on that canvas.
    nodes.push({
      kind: "image",
      assetId: design.upload.assetId,
      cx: w / 2,
      cy: h / 2,
      w: w + 2 * bleed,
      h: h + 2 * bleed,
      rotation: 0,
    });
    return { w, h, bleed, nodes, issues };
  }
  if (design.background) {
    if (!product.print.background)
      issues.push({
        code: "background",
        message: "This product cannot print a background colour.",
      });
    else {
      if (!legal(design.background))
        issues.push({
          code: "colour",
          message: "The background uses a colour this process cannot print.",
        });
      nodes.push({
        kind: "path",
        fill: design.background,
        cmds: outline("rect", w / 2, h / 2, w + 2 * bleed, h + 2 * bleed),
      });
    }
  }
  if (!design.elements.length)
    issues.push({ code: "empty", message: "The artwork is empty. Add some text or a logo." });
  for (const e of design.elements) {
    const elementId = e.id;
    if (!isInside(e, area))
      issues.push({
        elementId,
        code: "outside",
        message: `${label(e)} is outside the print area.`,
      });
    if (e.type !== "image" && !legal(e.color))
      issues.push({
        elementId,
        code: "colour",
        message: `${label(e)} uses a colour this process cannot print.`,
      });
    if (e.type === "shape")
      nodes.push({
        kind: "path",
        elementId,
        fill: e.color,
        cmds: outline(e.shape, e.cx, e.cy, e.w, e.h, e.rotation),
      });
    else if (e.type === "image")
      nodes.push({
        kind: "image",
        elementId,
        assetId: e.assetId,
        cx: e.cx,
        cy: e.cy,
        w: e.w,
        h: e.h,
        rotation: e.rotation,
      });
    else {
      const text = mergeText(e.text, row);
      if (!text.trim()) continue;
      const fit = fitText(fonts, e, text);
      if (fit.missing.length)
        issues.push({
          elementId,
          code: "glyph",
          message: `${label(e, text)} has characters this font cannot print: ${fit.missing.join(" ")}`,
        });
      if (fit.overflow)
        issues.push({
          elementId,
          code: "overflow",
          message: `${label(e, text)} does not fit even at its minimum size (${e.minPt} pt).`,
        });
      nodes.push({ kind: "path", elementId, fill: e.color, cmds: textCmds(e, fit) });
    }
  }
  return { w, h, bleed, nodes, issues };
}
const label = (e: Element, text?: string) =>
  e.type === "text"
    ? `“${(text ?? e.text).replace(/\n/g, " ").slice(0, 24)}”`
    : e.type === "image"
      ? "Your logo"
      : "A shape";

/** Refits a design to a new size: positions scale with the sheet, artwork scales evenly, everything stays printable. */
export function resizeDesign(d: Design, from: { w: number; h: number }, to: Area): Design {
  const s = Math.min(to.w / from.w, to.h / from.h);
  return {
    ...d,
    elements: d.elements.map((e) => {
      const moved = {
        ...e,
        cx: (e.cx * to.w) / from.w,
        cy: (e.cy * to.h) / from.h,
        w: e.w * s,
        h: e.h * s,
      };
      if (moved.type === "text") {
        moved.maxPt = Math.min(2000, Math.max(3, moved.maxPt * s));
        moved.minPt = Math.min(moved.minPt, moved.maxPt);
      }
      return constrain(moved, to);
    }),
  };
}

export interface SvgOptions {
  includeBleed?: boolean;
  href: (assetId: string) => string | undefined;
  clipShape?: Config["shape"];
  cornerMm?: number;
  /** Bare material colour, for previews only: never set for print. */ substrate?: string;
  overlay?: string;
  pixelWidth?: number;
}
/** Serialises a scene. Colours are schema-checked hex values and hrefs come from our own resolver. */
export function sceneToSvg(s: Scene, o: SvgOptions): string {
  const b = o.includeBleed ? s.bleed : 0,
    vw = s.w + 2 * b,
    vh = s.h + 2 * b;
  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const body = s.nodes
    .map((n) => {
      if (n.kind === "path") return `<path fill="${n.fill}" d="${pathData(n.cmds)}"/>`;
      const href = o.href(n.assetId);
      return href
        ? `<image href="${esc(href)}" x="${n.cx - n.w / 2}" y="${n.cy - n.h / 2}" width="${n.w}" height="${n.h}" preserveAspectRatio="xMidYMid meet" transform="rotate(${n.rotation} ${n.cx} ${n.cy})"/>`
        : "";
    })
    .join("");
  const edge = o.clipShape
    ? pathData(outline(o.clipShape, s.w / 2, s.h / 2, s.w, s.h, 0, o.cornerMm))
    : "";
  const clip = edge
    ? `<clipPath id="trim"><path d="${edge}"/></clipPath>${o.substrate ? `<path fill="${o.substrate}" d="${edge}"/>` : ""}`
    : "";
  const size = o.pixelWidth
    ? ` width="${o.pixelWidth}" height="${Math.round((o.pixelWidth * vh) / vw)}"`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${size} viewBox="${-b} ${-b} ${vw} ${vh}">${clip}<g${clip ? ' clip-path="url(#trim)"' : ""}>${body}</g>${o.overlay ?? ""}</svg>`;
}

/** The bare colour of the chosen material. */
export const substrateOf = (p: Pick<Product, "spec">, material?: string) =>
  (p.spec.materials.find((m) => m.id === material) ?? p.spec.materials[0]).swatch ?? "#ffffff";

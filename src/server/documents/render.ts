/** The print-file engine: scene -> PNG and scene -> vector PDF. Runs only on the server. */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { crc32 } from "node:zlib";
import { PDFiumLibrary } from "@hyzyla/pdfium";
import { Resvg } from "@resvg/resvg-js";
import {
  concatTransformationMatrix,
  cmyk,
  PDFDocument,
  PDFName,
  PDFOperator,
  PDFOperatorNames as Op,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFEmbeddedPage,
  type PDFImage,
} from "pdf-lib";
import sharp from "sharp";
import { loadFonts, type FontSet } from "@/core/design/fonts";
import { buildScene, outline, pathData, sceneToSvg, type Scene } from "@/core/design/scene";
import type { Config, Design, ProductPrint, Row } from "@/core/types";
import { loadAssets, MIME, readObject, type Asset } from "@/server/services/assets";
import { HttpError } from "@/server/platform/http";

let fonts: Promise<FontSet> | null = null;
export const serverFonts = () =>
  (fonts ??= loadFonts(async (f) => {
    const b = await readFile(path.join(process.cwd(), "public/fonts", f));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  }));

export interface Artwork {
  /** Raster version of each image, by asset id: always PNG or JPG. */
  images: Map<string, { mime: string; bytes: Uint8Array }>;
  pixels: Record<string, { width: number; height: number }>;
  /** Present for uploaded artwork: where it sits, and the original page if it is a PDF. */
  upload: { x: number; y: number; w: number; h: number; pdf: Uint8Array | null } | null;
  notes: string[];
}

async function rasterisePdf(
  bytes: Uint8Array,
  wPx: number,
): Promise<{ png: Buffer; w: number; h: number; pages: number }> {
  const lib = await PDFiumLibrary.init();
  try {
    const doc = await lib.loadDocument(bytes);
    const pages = doc.getPageCount(),
      page = doc.getPage(0),
      { originalWidth: w, originalHeight: h } = page.getOriginalSize();
    const image = await page.render({
      scale: wPx / w,
      render: (o) =>
        sharp(o.data, { raw: { width: o.width, height: o.height, channels: 4 } })
          .png()
          .toBuffer(),
    });
    doc.destroy();
    return { png: Buffer.from(image.data), w, h, pages };
  } finally {
    lib.destroy();
  }
}

/**
 * Loads everything a design refers to. Uploaded artwork is positioned here:
 * artwork supplied with bleed fills the bleed box, artwork at trim size is placed on the
 * trim, and any other proportion is centred inside the trim, never stretched or cropped.
 */
export async function loadArtwork(
  design: Design,
  config: Config,
  print: ProductPrint,
  ownerId: string,
  dpi: number,
): Promise<Artwork> {
  const ids = design.upload
    ? [design.upload.assetId]
    : design.elements.flatMap((e) => (e.type === "image" ? [e.assetId] : []));
  const assets = await loadAssets(ids, ownerId);
  const art: Artwork = { images: new Map(), pixels: {}, upload: null, notes: [] };
  if (design.upload) {
    const a = assets.get(design.upload.assetId)!,
      bytes = await readObject("artwork", a.path),
      b = print.bleedMm;
    const W = config.widthMm + 2 * b,
      H = config.heightMm + 2 * b,
      px = (mm: number) => Math.round((mm / 25.4) * dpi);
    let source: Uint8Array = bytes,
      sw: number,
      sh: number;
    if (a.kind === "pdf") {
      const r = await rasterisePdf(bytes, px(W)).catch(() => {
        throw new HttpError(400, "We could not render this file. Try exporting it as a PDF again.");
      });
      ({ w: sw, h: sh } = r);
      source = r.png;
      if (r.pages > 1) art.notes.push(`The file has ${r.pages} pages. Only page 1 is used.`);
    } else ({ width_px: sw, height_px: sh } = a as { width_px: number; height_px: number });
    const near = (x: number, y: number) => Math.abs(x / y - 1) < 0.01,
      ratio = sw / sh;
    let w: number, h: number;
    // A PDF states its real size, so match on that before falling back to proportions.
    const isTrim = a.kind === "pdf" ? near((sw * 25.4) / 72, config.widthMm) : false;
    if (!isTrim && near(ratio, W / H)) {
      w = W;
      h = H;
    } else if (near(ratio, config.widthMm / config.heightMm)) {
      w = config.widthMm;
      h = config.heightMm;
      if (b)
        art.notes.push(
          `The artwork has no bleed. Allow ${b} mm on each edge if colour should run to the edge.`,
        );
    } else {
      const k = Math.min(config.widthMm / sw, config.heightMm / sh);
      w = sw * k;
      h = sh * k;
      art.notes.push(
        "The artwork's proportions differ from the chosen size, so it has been centred with blank space around it.",
      );
    }
    const x = (config.widthMm - w) / 2,
      y = (config.heightMm - h) / 2;
    if (a.kind !== "pdf" && a.kind !== "svg") {
      const eff = Math.round(sw / (w / 25.4));
      if (eff < print.dpi / 2)
        art.notes.push(
          `The image prints at ${eff} dpi. We recommend ${print.dpi} dpi for a sharp result.`,
        );
    }
    const inner = await sharp(source, {
      limitInputPixels: 120e6,
      density: a.kind === "svg" ? 300 : undefined,
    })
      .resize(px(w), px(h), { fit: "fill" })
      .png()
      .toBuffer();
    const left = Math.max(0, Math.min(px(W) - px(w), px(x + b))),
      top = Math.max(0, Math.min(px(H) - px(h), px(y + b)));
    const sheet = await sharp({
      create: {
        width: px(W),
        height: px(H),
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      },
    })
      .composite([{ input: inner, left, top }])
      .png()
      .toBuffer();
    art.images.set(a.id, { mime: "image/png", bytes: sheet });
    art.pixels[a.id] = { width: sw, height: sh };
    art.upload = { x, y, w, h, pdf: a.kind === "pdf" ? bytes : null };
    return art;
  }
  await Promise.all(
    [...assets.values()].map(async (a: Asset) => {
      if (a.kind === "pdf")
        throw new HttpError(
          400,
          "PDF files can be used as finished artwork, not as a logo inside a design.",
        );
      const bytes = await readObject("artwork", a.path);
      if (a.kind === "svg") {
        const el = design.elements
          .filter((e) => e.type === "image" && e.assetId === a.id)
          .map((e) => e.w);
        const width = Math.min(8000, Math.ceil((Math.max(...el) / 25.4) * dpi));
        art.images.set(a.id, {
          mime: "image/png",
          bytes: await sharp(bytes, { density: 300 }).resize({ width }).png().toBuffer(),
        });
      } else art.images.set(a.id, { mime: MIME[a.kind], bytes });
      art.pixels[a.id] = { width: a.width_px!, height: a.height_px! };
    }),
  );
  return art;
}

/** Writes the physical resolution into a PNG so it opens at the right size. */
export function withDpi(png: Uint8Array, dpi: number): Buffer {
  const ppm = Math.round(dpi / 0.0254),
    chunk = Buffer.alloc(21);
  chunk.writeUInt32BE(9, 0);
  chunk.write("pHYs", 4, "latin1");
  chunk.writeUInt32BE(ppm, 8);
  chunk.writeUInt32BE(ppm, 12);
  chunk[16] = 1;
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 17)), 17);
  return Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]); // straight after IHDR
}
const hrefs = (a: Artwork) => {
  const cache = new Map<string, string>();
  return (id: string) => {
    const i = a.images.get(id);
    if (i && !cache.has(id))
      cache.set(id, `data:${i.mime};base64,${Buffer.from(i.bytes).toString("base64")}`);
    return cache.get(id);
  };
};
export function printPng(scene: Scene, art: Artwork, dpi: number): Buffer {
  const width = Math.round(((scene.w + 2 * scene.bleed) / 25.4) * dpi);
  const svg = sceneToSvg(scene, { includeBleed: true, href: hrefs(art), pixelWidth: width });
  return withDpi(
    new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } })
      .render()
      .asPng(),
    dpi,
  );
}
export function proofPng(
  scene: Scene,
  art: Artwork,
  config: Config,
  print: ProductPrint,
  substrate = "#ffffff",
): Buffer {
  const width = scene.w >= scene.h ? 1400 : Math.round((1400 * scene.w) / scene.h);
  const holes = holeCentres(scene, print)
    .map(
      (h) =>
        `<circle cx="${h.x}" cy="${h.y}" r="${h.r}" fill="#ffffff" stroke="#9a9a94" stroke-width="0.3"/>`,
    )
    .join("");
  const edge = `<path d="${pathData(outline(config.shape, scene.w / 2, scene.h / 2, scene.w, scene.h, 0, print.cornerMm))}" fill="none" stroke="#9a9a94" stroke-width="${scene.w / 700}"/>`;
  const svg = sceneToSvg(scene, {
    href: hrefs(art),
    clipShape: config.shape,
    cornerMm: print.cornerMm,
    substrate,
    overlay: holes + edge,
    pixelWidth: width,
  });
  return new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng();
}
export const holeCentres = (s: { w: number; h: number }, p: ProductPrint) =>
  p.holes
    ? [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].map(([i, j]) => ({
        x: i ? s.w - p.holes!.insetMm : p.holes!.insetMm,
        y: j ? s.h - p.holes!.insetMm : p.holes!.insetMm,
        r: p.holes!.radiusMm,
      }))
    : [];

const PT = 72 / 25.4,
  SLUG = 8;
/**
 * Vector PDF, one page per scene. Sets TrimBox and BleedBox, adds crop marks outside the
 * bleed, and draws the cutting line in a spot colour named CutContour, which cutters look for.
 */
export async function printPdf(
  scenes: Scene[],
  art: Artwork,
  config: Config,
  print: ProductPrint,
  title: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator("Pressworks");
  doc.setProducer("Pressworks print engine");
  const images = new Map<string, PDFImage>();
  let vector: PDFEmbeddedPage | null = null;
  if (art.upload?.pdf) [vector] = await doc.embedPdf(art.upload.pdf, [0]);
  else
    for (const [id, i] of art.images)
      images.set(
        id,
        i.mime === "image/jpeg" ? await doc.embedJpg(i.bytes) : await doc.embedPng(i.bytes),
      );
  const fn = doc.context.obj({
    FunctionType: 2,
    Domain: [0, 1],
    C0: [0, 0, 0, 0],
    C1: [0, 1, 0, 0],
    N: 1,
  });
  const spot = doc.context.register(
    doc.context.obj([
      PDFName.of("Separation"),
      PDFName.of("CutContour"),
      PDFName.of("DeviceCMYK"),
      doc.context.register(fn),
    ]),
  );
  for (const s of scenes) {
    const m = s.bleed + SLUG,
      pw = (s.w + 2 * m) * PT,
      ph = (s.h + 2 * m) * PT;
    const page = doc.addPage([pw, ph]),
      X = (mm: number) => (mm + m) * PT,
      Y = (mm: number) => ph - (mm + m) * PT;
    page.setTrimBox(X(0), Y(s.h), s.w * PT, s.h * PT);
    page.setBleedBox(
      X(-s.bleed),
      Y(s.h + s.bleed),
      (s.w + 2 * s.bleed) * PT,
      (s.h + 2 * s.bleed) * PT,
    );
    const at = { x: X(0), y: Y(0), scale: PT };
    for (const n of s.nodes) {
      if (n.kind === "path") {
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(n.fill.slice(i, i + 2), 16) / 255);
        if (n.cmds.length)
          page.drawSvgPath(pathData(n.cmds), { ...at, color: rgb(r, g, b), borderWidth: 0 });
      } else if (vector && art.upload) {
        page.drawPage(vector, {
          x: X(art.upload.x),
          y: Y(art.upload.y + art.upload.h),
          width: art.upload.w * PT,
          height: art.upload.h * PT,
        });
      } else {
        const img = images.get(n.assetId);
        if (!img) throw new Error(`Image ${n.assetId} was not loaded`);
        const k = Math.min(n.w / img.width, n.h / img.height),
          w = img.width * k * PT,
          h = img.height * k * PT,
          a = (-n.rotation * Math.PI) / 180;
        page.pushOperators(
          pushGraphicsState(),
          concatTransformationMatrix(
            Math.cos(a),
            Math.sin(a),
            -Math.sin(a),
            Math.cos(a),
            X(n.cx),
            Y(n.cy),
          ),
        );
        page.drawImage(img, { x: -w / 2, y: -h / 2, width: w, height: h });
        page.pushOperators(popGraphicsState());
      }
    }
    // Crop marks, kept 1 mm clear of the bleed.
    const g = s.bleed + 1,
      e = m - 1;
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      page.drawLine({
        start: { x: X(x1), y: Y(y1) },
        end: { x: X(x2), y: Y(y2) },
        thickness: 0.25,
        color: cmyk(1, 1, 1, 1),
      });
    for (const x of [0, s.w]) {
      line(x, -g, x, -e);
      line(x, s.h + g, x, s.h + e);
    }
    for (const y of [0, s.h]) {
      line(-g, y, -e, y);
      line(s.w + g, y, s.w + e, y);
    }
    page.node
      .normalizedEntries()
      .Resources.set(PDFName.of("ColorSpace"), doc.context.obj({ Cut: spot }));
    const cuts = [
      outline(config.shape, s.w / 2, s.h / 2, s.w, s.h, 0, print.cornerMm),
      ...holeCentres(s, print).map((c) => outline("ellipse", c.x, c.y, c.r * 2, c.r * 2)),
    ];
    const f = (v: number) => v.toFixed(3);
    page.pushOperators(
      pushGraphicsState(),
      PDFOperator.of(Op.StrokingColorspace, [PDFName.of("Cut")]),
      PDFOperator.of(Op.StrokingColorN, ["1"]),
      PDFOperator.of(Op.SetLineWidth, ["0.25"]),
    );
    for (const cut of cuts) {
      for (const c of cut) {
        if (c.t === "M") page.pushOperators(PDFOperator.of(Op.MoveTo, [f(X(c.x)), f(Y(c.y))]));
        else if (c.t === "L") page.pushOperators(PDFOperator.of(Op.LineTo, [f(X(c.x)), f(Y(c.y))]));
        else if (c.t === "C")
          page.pushOperators(
            PDFOperator.of(
              Op.AppendBezierCurve,
              [c.x1, c.x2, c.x].flatMap((x, i) => [f(X(x)), f(Y([c.y1, c.y2, c.y][i]))]),
            ),
          );
        else page.pushOperators(PDFOperator.of(Op.ClosePath));
      }
      page.pushOperators(PDFOperator.of(Op.StrokePath));
    }
    page.pushOperators(popGraphicsState());
  }
  return doc.save();
}

/** Builds one scene per row and refuses anything that cannot be produced. */
export async function printableScenes(
  design: Design,
  config: Config,
  print: ProductPrint,
  rows: Row[] | null,
): Promise<Scene[]> {
  const f = await serverFonts(),
    problems: string[] = [];
  const scenes = (rows ?? [undefined]).map((row, i) => {
    const s = buildScene(f, design, config, { print }, row);
    for (const p of s.issues) problems.push(rows ? `Row ${i + 1}: ${p.message}` : p.message);
    return s;
  });
  if (problems.length)
    throw new HttpError(
      422,
      problems[0] + (problems.length > 1 ? ` (and ${problems.length - 1} more)` : ""),
      problems.slice(0, 50),
    );
  return scenes;
}

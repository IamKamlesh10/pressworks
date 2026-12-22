import { mkdirSync, writeFileSync } from "node:fs";
import { PDFiumLibrary } from "@hyzyla/pdfium";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { expect, it } from "vitest";
import { designSchema, printSchema, type Config } from "@/core/types";
import { printableScenes, printPdf, printPng, type Artwork } from "@/server/documents/render";

const print = printSchema.parse({
  bleedMm: 3,
  safeMm: 12,
  dpi: 150,
  holes: { insetMm: 7, radiusMm: 2.5 },
});
const config: Config = {
  widthMm: 210,
  heightMm: 180,
  shape: "rect",
  material: "x",
  finish: "y",
  quantity: 2,
  variableData: true,
};
const id = "7b8e9c1e-3f7a-4c56-9d59-0a5a3a0f1c11";
const design = designSchema.parse({
  background: "#14213d",
  elements: [
    {
      id: "n",
      type: "text",
      text: "{{number}}",
      cx: 105,
      cy: 74,
      w: 180,
      h: 90,
      font: "archivo",
      color: "#fca311",
      maxPt: 360,
      minPt: 40,
    },
    {
      id: "s",
      type: "shape",
      shape: "ellipse",
      cx: 60,
      cy: 145,
      w: 50,
      h: 20,
      rotation: 20,
      color: "#ffffff",
    },
    { id: "i", type: "image", assetId: id, cx: 150, cy: 145, w: 40, h: 20, rotation: 30 },
  ],
});

it("prints the same artwork to PDF and PNG, one page per row, with the right boxes", async () => {
  const logo = await sharp({
    create: { width: 400, height: 200, channels: 3, background: "#e4572e" },
  })
    .png()
    .toBuffer();
  const art: Artwork = {
    images: new Map([[id, { mime: "image/png", bytes: logo }]]),
    pixels: {},
    upload: null,
    notes: [],
  };
  const scenes = await printableScenes(design, config, print, [
    { number: "101" },
    { number: "2046" },
  ]);
  const pdf = await printPdf(scenes, art, config, print, "t"),
    png = printPng(scenes[0], art, 150);
  const doc = await PDFDocument.load(pdf),
    page = doc.getPage(0),
    mm = (pt: number) => (pt * 25.4) / 72;
  expect(doc.getPageCount()).toBe(2);
  expect(mm(page.getTrimBox().width)).toBeCloseTo(210, 3);
  expect(mm(page.getBleedBox().height)).toBeCloseTo(186, 3);
  expect(
    Buffer.from(pdf).toString("latin1") +
      (await PDFDocument.load(pdf)).context
        .enumerateIndirectObjects()
        .map(([, o]) => o.toString())
        .join(),
  ).toContain("CutContour");
  const meta = await sharp(png).metadata();
  expect([meta.width, meta.density]).toEqual([Math.round((216 / 25.4) * 150), 150]);

  const lib = await PDFiumLibrary.init(),
    d = await lib.loadDocument(pdf);
  const r = await d.getPage(0).render({
    scale: 150 / 72,
    render: (o) =>
      sharp(o.data, { raw: { width: o.width, height: o.height, channels: 4 } })
        .png()
        .toBuffer(),
  });
  // Compared inside the safe area, clear of the cutting line that only the PDF carries.
  const px = (v: number) => Math.round((v / 25.4) * 150),
    box = { width: px(186), height: px(156) };
  const crop = (img: Uint8Array, at: number, dx = 0, dy = 0) =>
    sharp(img)
      .extract({ left: px(at) + dx, top: px(at) + dy, ...box })
      .removeAlpha()
      .raw()
      .toBuffer();
  const b = await crop(png, 3 + 12);
  // The two rasters round their page size differently, so allow a one-pixel shift and take the best match.
  let best = 1;
  for (const dx of [-1, 0, 1])
    for (const dy of [-1, 0, 1]) {
      const a = await crop(r.data, 8 + 3 + 12, dx, dy);
      let diff = 0;
      for (let i = 0; i < a.length; i += 3)
        if (
          Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) >
          120
        )
          diff++;
      best = Math.min(best, diff / (a.length / 3));
    }
  if (process.env.OUT) {
    mkdirSync(process.env.OUT, { recursive: true });
    writeFileSync(`${process.env.OUT}/pdf.png`, r.data);
    writeFileSync(`${process.env.OUT}/png.png`, png);
  }
  // Only edge pixels may differ. This caught quadratic curves being drawn wrongly in PDFs.
  if (process.env.OUT) console.log("difference", best);
  expect(best).toBeLessThan(0.004);
});
it("refuses a row that cannot be printed and says which", async () => {
  const d = structuredClone(design);
  (d.elements[0] as { minPt: number }).minPt = 200;
  await expect(
    printableScenes(d, config, print, [{ number: "1" }, { number: "123456789" }]),
  ).rejects.toThrow(/Row 2/);
});

import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { money } from "@/core/orders/pricing";
import type { Order, Item } from "@/server/services/orders";

const ink = rgb(0.078, 0.094, 0.165),
  grey = rgb(0.341, 0.361, 0.431),
  accent = rgb(0.184, 0.29, 0.612);

export async function invoicePdf(o: Order, item: Item): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = async (n: string) =>
    doc.embedFont(await readFile(path.join(process.cwd(), "public/fonts", n)));
  const [reg, regX, bold, boldX] = await Promise.all(
    [
      "plus-jakarta-sans-latin-400-normal.ttf",
      "plus-jakarta-sans-latin-ext-400-normal.ttf",
      "plus-jakarta-sans-latin-700-normal.ttf",
      "plus-jakarta-sans-latin-ext-700-normal.ttf",
    ].map(font),
  );
  const page: PDFPage = doc.addPage([595.28, 841.89]);
  const sets = new Map<PDFFont, Set<number>>(
    [reg, regX, bold, boldX].map((f) => [f, new Set(f.getCharacterSet())]),
  );
  /** Draws text, switching to the extended font for letters the main one lacks. */
  const text = (
    s: string,
    x: number,
    y: number,
    o2: { size?: number; b?: boolean; color?: typeof ink; right?: boolean } = {},
  ) => {
    const size = o2.size ?? 10,
      [main, ext] = o2.b ? [bold, boldX] : [reg, regX];
    const parts = [...s].map((c) => {
      const cp = c.codePointAt(0)!;
      return sets.get(main)!.has(cp)
        ? { f: main, c }
        : sets.get(ext)!.has(cp)
          ? { f: ext, c }
          : { f: main, c: "?" };
    });
    let cx = x - (o2.right ? parts.reduce((n, p) => n + p.f.widthOfTextAtSize(p.c, size), 0) : 0);
    for (const p of parts) {
      page.drawText(p.c, { x: cx, y, size, font: p.f, color: o2.color ?? ink });
      cx += p.f.widthOfTextAtSize(p.c, size);
    }
  };
  const L = 48,
    R = 547,
    paid = o.payment_status === "paid",
    date = (d: string | null) =>
      d
        ? new Date(d).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Europe/London",
          })
        : "";
  page.drawRectangle({ x: L, y: 775, width: 14, height: 14, color: accent });
  text("Pressworks", L + 22, 776, { size: 18, b: true });
  text(paid ? "Invoice and receipt" : "Quote", R, 776, { size: 18, b: true, right: true });
  text(o.number, R, 756, { right: true, color: grey });
  text(`${paid ? "Paid" : "Issued"} ${date(o.paid_at ?? o.created_at)}`, R, 742, {
    right: true,
    color: grey,
  });
  text("Billed to", L, 700, { color: grey, size: 9 });
  [
    o.customer_name,
    o.company,
    o.address.line1,
    o.address.line2,
    [o.address.city, o.address.postcode].filter(Boolean).join(" "),
    o.customer_email,
  ]
    .filter(Boolean)
    .forEach((l, i) => text(l!, L, 685 - i * 14, { b: i === 0 }));
  let y = 575;
  const rule = () =>
    page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.6, color: ink });
  text("Description", L, y + 8, { size: 9, color: grey });
  text("Net", R, y + 8, { size: 9, color: grey, right: true });
  rule();
  const row = (a: string, b: string, sub?: string) => {
    y -= 22;
    text(a, L, y);
    text(b, R, y, { right: true });
    if (sub) {
      y -= 14;
      text(sub, L, y, { size: 9, color: grey });
    }
  };
  const goods = item.net_pence - item.setup_pence;
  const desc =
    item.description.length > 82 ? item.description.slice(0, 81) + "…" : item.description;
  row(
    desc,
    money(goods),
    `${item.quantity} units${Number(item.discount_percent) ? `, ${Number(item.discount_percent)}% volume discount applied` : ""}${item.data_rows ? ", personalised from data file" : ""}`,
  );
  if (item.setup_pence) row("Job setup", money(item.setup_pence));
  row("UK delivery", "Included");
  y -= 14;
  rule();
  row("Net", money(o.net_pence));
  row(`VAT at ${Number(o.vat_rate) * 100}%`, money(o.vat_pence));
  y -= 28;
  text(paid ? "Total paid" : "Total to pay", L, y, { b: true, size: 13 });
  text(money(o.total_pence), R, y, { b: true, size: 13, right: true });
  if (o.payment_method === "test") {
    y -= 30;
    text("Test checkout. No money was taken and this is not a VAT invoice.", L, y, {
      color: accent,
    });
  }
  doc.setTitle(`${paid ? "Invoice" : "Quote"} ${o.number}`);
  return doc.save();
}

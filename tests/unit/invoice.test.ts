import { writeFileSync } from "node:fs";
import { PDFiumLibrary } from "@hyzyla/pdfium";
import sharp from "sharp";
import { expect, it } from "vitest";
import { invoicePdf } from "@/server/documents/invoice";
it("draws an invoice whose text reads back, accents included", async () => {
  const order = {
    number: "PW-1001",
    customer_name: "Łukasz O'Brien",
    customer_email: "l@example.com",
    company: "Tŷ Coch Ltd",
    address: { line1: "12 Tanner's Yard", city: "Bristol", postcode: "BS1 6QA" },
    payment_status: "paid",
    payment_method: "test",
    paid_at: "2026-12-22T10:00:00Z",
    created_at: "2026-12-22T09:00:00Z",
    vat_rate: 0.2,
    net_pence: 3650,
    vat_pence: 730,
    total_pence: 4380,
  };
  const item = {
    description: "Die-cut stickers, 60 × 60 mm, White vinyl",
    quantity: 100,
    net_pence: 3650,
    setup_pence: 500,
    discount_percent: 10,
    data_rows: null,
  };
  const pdf = await invoicePdf(order as never, item as never),
    lib = await PDFiumLibrary.init(),
    page = (await lib.loadDocument(pdf)).getPage(0),
    text = page.getText().replace(/\s+/g, " ");
  if (process.env.OUT)
    writeFileSync(
      `${process.env.OUT}/invoice.png`,
      (
        await page.render({
          scale: 1.5,
          render: (o) =>
            sharp(o.data, { raw: { width: o.width, height: o.height, channels: 4 } })
              .png()
              .toBuffer(),
        })
      ).data,
    );
  for (const t of ["Łukasz O'Brien", "Tŷ Coch Ltd", "£43.80", "10% volume discount"])
    expect(text).toContain(t);
});

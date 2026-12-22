/** File naming: OrderID_ProductType_Date_Output, grouped in one directory per order and proof version. */
const clean = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
export const outputName = (
  order: string,
  productSlug: string,
  date: Date,
  output: string,
  ext: string,
) =>
  `${clean(order)}_${clean(productSlug)}_${date.toISOString().slice(0, 10)}_${clean(output)}.${ext}`;
export const orderDir = (order: string, version: number) => `${clean(order)}/v${version}`;
export const rowOutput = (index: number, key: string) =>
  `row-${String(index + 1).padStart(4, "0")}${clean(key) ? `-${clean(key)}` : ""}`;

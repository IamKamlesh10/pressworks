import "server-only";
import Papa from "papaparse";
import type { Item, Order } from "@/server/services/orders";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { timeZone: "Europe/London" });
/** Stops a spreadsheet treating customer text as a formula. */
const safe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

/** One order in the field names Xero's Accounting API and its CSV import both use. */
export const toXeroLine = (o: Order & { order_items: Item[] }) =>
  o.order_items.map((i) => ({
    "*ContactName": safe(o.company || o.customer_name),
    EmailAddress: safe(o.customer_email),
    POAddressLine1: safe(o.address.line1 ?? ""),
    POCity: safe(o.address.city ?? ""),
    POPostalCode: safe(o.address.postcode ?? ""),
    POCountry: "United Kingdom",
    "*InvoiceNumber": o.number,
    Reference: safe(o.payment_reference ?? ""),
    "*InvoiceDate": day(o.paid_at ?? o.created_at),
    "*DueDate": day(o.paid_at ?? o.created_at),
    // Line totals, not unit prices: Xero rounds unit × quantity itself and would drift from what was charged.
    "*Description": safe(`${i.quantity} × ${i.description}`),
    "*Quantity": 1,
    "*UnitAmount": (i.net_pence / 100).toFixed(2),
    "*AccountCode": "200",
    "*TaxType": "20% (VAT on Income)",
    TaxAmount: (o.vat_pence / 100).toFixed(2),
    Currency: o.currency,
  }));
export const xeroCsv = (orders: (Order & { order_items: Item[] })[]) =>
  Papa.unparse(orders.flatMap(toXeroLine));

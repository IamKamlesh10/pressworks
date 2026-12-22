import Papa from "papaparse";
import type { Row } from "@/core/types";

export const MAX_ROWS = 500;
export interface CsvResult {
  rows: Row[];
  columns: string[];
  errors: string[];
}

/** Parses a data file against the placeholders used in the artwork. */
export function parseCsv(text: string, required: string[]): CsvResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (v) => v.trim(),
  });
  const columns = (parsed.meta.fields ?? []).filter(Boolean),
    errors: string[] = [];
  if (!columns.length || !parsed.data.length)
    return {
      rows: [],
      columns,
      errors: ["The file needs a header row and at least one row of data."],
    };
  if (parsed.data.length > MAX_ROWS)
    errors.push(`The file has ${parsed.data.length} rows; the limit is ${MAX_ROWS} per order.`);
  const missing = required.filter((r) => !columns.includes(r));
  if (missing.length)
    errors.push(
      `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Found: ${columns.join(", ")}.`,
    );
  for (const e of parsed.errors.filter((e) => e.code !== "UndetectableDelimiter").slice(0, 5))
    errors.push(`Row ${(e.row ?? 0) + 2}: ${e.message}`);
  const rows = parsed.data.map((r) =>
    Object.fromEntries(columns.map((c) => [c, String(r[c] ?? "")])),
  );
  const blank = missing.length
    ? []
    : rows.flatMap((r, i) => (required.some((k) => !r[k]) ? [i + 2] : []));
  if (blank.length)
    errors.push(
      `Empty values on line${blank.length > 1 ? "s" : ""} ${blank.slice(0, 8).join(", ")}${blank.length > 8 ? "…" : ""}.`,
    );
  return { rows, columns, errors };
}

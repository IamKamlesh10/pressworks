"use client";
import type { PanelProps } from "../panel-props";

/** A small CSV with the right columns, as a download link. */
function exampleCsv(keys: string[], minimum: number) {
  const rows = Array.from({ length: Math.max(3, minimum) }, (_, i) =>
    keys.map((k) => (/num|no\.?$/.test(k) ? 101 + i : `${k} ${i + 1}`)).join(","),
  );
  return `data:text/csv;charset=utf-8,${encodeURIComponent([keys.join(","), ...rows].join("\n"))}`;
}

/** The Data file tab: one CSV row per printed item. */
export function DataPanel({ props, editor, actions }: PanelProps) {
  const { product: p } = props,
    { keys, csv, setCsv } = editor,
    { busy, csvErrors } = actions;
  return (
    <div className="grid gap-4">
      <p>Add one row per item. Each row becomes its own print file.</p>
      {keys.length ? (
        <p>
          Your CSV needs {keys.length === 1 ? "a column" : "columns"} named{" "}
          <strong>{keys.join(", ")}</strong>.{" "}
          <a className="link" download="example.csv" href={exampleCsv(keys, p.spec.quantity.min)}>
            Download an example
          </a>
        </p>
      ) : (
        <p>
          First add a data field to your design: select some text and choose{" "}
          <strong>Insert data field</strong>, or start from a template.
        </p>
      )}
      <label
        className={`btn ${!keys.length || busy ? "pointer-events-none opacity-50" : "btn-primary"}`}
      >
        {busy === "csv" ? "Checking every row…" : csv ? "Replace CSV" : "Upload CSV"}
        <input
          type="file"
          className="sr-only"
          accept=".csv,text/csv"
          disabled={!keys.length || !!busy}
          onChange={(e) => {
            actions.loadCsv(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {csv && (
        <div className="flex items-center justify-between gap-3 border-y border-line py-2">
          <span className="truncate">
            <strong>{csv.name}</strong>, {csv.rows.length} rows
          </span>
          <button type="button" className="link text-sm" onClick={() => setCsv(null)}>
            Remove
          </button>
        </div>
      )}
      {csvErrors.length > 0 && (
        <div role="alert" className="border-l-4 border-danger bg-raised p-3">
          <p className="font-semibold">Fix these and upload again</p>
          <ul className="text-sm">
            {csvErrors.slice(0, 10).map((e) => (
              <li key={e}>{e}</li>
            ))}
            {csvErrors.length > 10 && <li>and {csvErrors.length - 10} more</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

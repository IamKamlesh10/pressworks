"use client";
import type { PanelProps } from "../panel-props";

/** The Upload artwork tab: use a finished file as the whole design. */
export function UploadPanel({ props, editor, actions }: PanelProps) {
  const { product: p } = props,
    { width, height, design, preview } = editor,
    { busy } = actions,
    bleed = p.print.bleedMm;
  return (
    <div className="grid gap-4">
      <p>Already have finished artwork? Upload a PDF, AI, SVG, PNG or JPG up to 25 MB.</p>
      <ul className="border-t border-line text-sm">
        {[
          [
            "Document size",
            `${width + 2 * bleed} × ${height + 2 * bleed} mm${bleed ? ` including ${bleed} mm bleed` : ""}`,
          ],
          ["Keep clear of the edge", `${p.print.safeMm} mm`],
          ["Images", `${p.print.dpi} dpi`],
        ].map(([a, b]) => (
          <li key={a} className="flex justify-between gap-3 border-b border-line py-2">
            <span className="text-muted">{a}</span>
            <strong className="text-right">{b}</strong>
          </li>
        ))}
      </ul>
      <label className={`btn btn-primary ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {busy === "upload" ? "Checking your file…" : design.upload ? "Replace file" : "Choose file"}
        <input
          data-testid="upload"
          type="file"
          className="sr-only"
          accept=".pdf,.ai,.svg,.png,.jpg,.jpeg"
          disabled={!!busy}
          onChange={(e) => {
            actions.uploadWhole(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {preview?.notes.map((n) => (
        <p key={n} className="border-l-4 border-[#f3a712] bg-white p-3 text-sm">
          {n}
        </p>
      ))}
    </div>
  );
}

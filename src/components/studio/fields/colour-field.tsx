"use client";
export function ColourField({
  label,
  value,
  palette,
  onChange,
  none,
  fixed,
}: {
  label: string;
  value: string | null;
  palette: string[];
  onChange: (c: string | null) => void;
  none?: string;
  fixed?: boolean;
}) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {none && (
          <button
            type="button"
            aria-pressed={!value}
            className={`btn btn-sm ${!value ? "border-accent bg-accent text-white" : ""}`}
            onClick={() => onChange(null)}
          >
            {none}
          </button>
        )}
        {palette.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            aria-pressed={value?.toLowerCase() === c}
            className={`size-9 rounded-sm border border-edge ${value?.toLowerCase() === c ? "outline-2 outline-offset-2 outline-ink" : ""}`}
            style={{ background: c }}
            onClick={() => onChange(c)}
          />
        ))}
        {!fixed && (
          <input
            type="color"
            aria-label={`${label}: any colour`}
            className="h-9 w-12 rounded-sm border border-edge bg-white p-0.5"
            value={value ?? "#ffffff"}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </div>
      {fixed && <p className="mt-1.5 text-sm text-muted">This process prints in one colour.</p>}
    </fieldset>
  );
}

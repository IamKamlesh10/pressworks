"use client";

/** Lets a number be half typed; applies it once it is valid. */
export function NumberField({
  id,
  label,
  value,
  on,
  min,
  max,
  step,
}: {
  id: string;
  label: string;
  value: number;
  on: (n: number) => void;
  min?: number;
  max?: number;
  step: number;
}) {
  return (
    <div className="flex flex-col justify-end">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        key={value}
        type="number"
        className="field tabular-nums"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        onBlur={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n) && n !== value)
            on(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </div>
  );
}

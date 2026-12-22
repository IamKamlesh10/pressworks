"use client";
import { useState } from "react";
import { money } from "@/core/orders/pricing";
export interface Day {
  day: string;
  total: number;
  orders: number;
}
const name = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
/** Daily takings: one series, one hue, with a value for any day on hover, focus or tap. */
export function RevenueChart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null),
    W = 900,
    H = 220,
    L = 58,
    B = 24,
    T = 10,
    top = Math.max(1, ...days.map((d) => d.total));
  const raw = top / 3,
    mag = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 5, 10].map((k) => k * mag).find((s) => s >= raw)!,
    max = step * Math.ceil(top / step),
    slot = (W - L) / days.length,
    bw = Math.min(24, Math.max(1.5, slot - 2)),
    y = (v: number) => T + (H - T - B) * (1 - v / max);
  const every = Math.ceil(days.length / 7),
    d = at === null ? null : days[at];
  return (
    <div>
      <p className="mb-2 h-6 text-sm" aria-live="polite">
        {d ? (
          <>
            <strong className="tabular-nums">{money(d.total)}</strong> on {name(d.day)}, {d.orders}{" "}
            {d.orders === 1 ? "order" : "orders"}
          </>
        ) : (
          <span className="text-muted">Point at a day to see its takings</span>
        )}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Takings per day"
        onPointerLeave={() => setAt(null)}
      >
        {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)">
              £{(v / 100).toLocaleString("en-GB")}
            </text>
          </g>
        ))}
        {days.map((x, i) => {
          const cx = L + slot * (i + 0.5),
            h = y(0) - y(x.total),
            r = Math.min(4, bw / 2, h);
          return (
            <g key={x.day}>
              {x.total > 0 && (
                <path
                  d={`M${cx - bw / 2} ${y(0)}V${y(x.total) + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z`}
                  fill={at === i ? "var(--color-ink)" : "var(--color-chart)"}
                />
              )}
              {i % every === 0 && (
                <text x={cx} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--color-muted)">
                  {name(x.day)}
                </text>
              )}
              <rect
                x={cx - slot / 2}
                y={0}
                width={slot}
                height={H - B}
                fill="transparent"
                onPointerEnter={() => setAt(i)}
                onPointerDown={() => setAt(i)}
              />
            </g>
          );
        })}
      </svg>
      <details className="mt-3">
        <summary className="link w-fit text-sm">Show as a table</summary>
        <table className="mt-2 w-full max-w-md text-sm tabular-nums">
          <thead>
            <tr className="text-left">
              <th scope="col">Day</th>
              <th scope="col" className="text-right">
                Orders
              </th>
              <th scope="col" className="text-right">
                Takings
              </th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((x) => x.orders)
              .map((x) => (
                <tr key={x.day} className="border-t border-line">
                  <td className="py-1">{name(x.day)}</td>
                  <td className="text-right">{x.orders}</td>
                  <td className="text-right">{money(x.total)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

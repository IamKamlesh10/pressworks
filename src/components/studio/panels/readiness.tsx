"use client";
import type { Score } from "@/core/design/score";

/** How ready the design is to print, with the reason for each mark lost. */
export function Readiness({ score }: { score: Score }) {
  return (
    <details className="border-t border-line pt-4">
      <summary className="flex items-center justify-between font-semibold">
        <span>Print readiness</span>
        <span className={`tabular-nums ${score.value === 100 ? "text-good" : "text-warn"}`}>
          {score.value} / 100
        </span>
      </summary>
      <ul className="mt-2 grid gap-1 text-sm">
        {score.checks.map((c) => (
          <li key={c.label}>
            <span className={c.ok ? "text-good" : "text-accent-dark"}>{c.ok ? "✓" : "✕"}</span>{" "}
            <strong>{c.label}.</strong> {c.detail}
          </li>
        ))}
      </ul>
    </details>
  );
}

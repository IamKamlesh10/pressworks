import { STAGES, type Stage } from "@/core/types";
import type { Order, Proof } from "@/server/services/orders";

export const STAGE_NAME: Record<Stage, string> = {
  quote: "Quote",
  order: "Order",
  artwork: "Artwork",
  proof: "Proof",
  production: "Production",
  completed: "Completed",
};
export const PROOF_NAME: Record<Proof["status"], string> = {
  pending: "Awaiting approval",
  changes_requested: "Changes requested",
  approved: "Approved",
  superseded: "Replaced",
};
export const FILES_NAME: Record<Order["files_status"], string> = {
  locked: "Locked",
  generating: "Making files",
  ready: "Ready",
  failed: "Failed",
};
const box = "inline-block whitespace-nowrap rounded-sm px-2 py-0.5 text-sm font-semibold";
export const StageTag = ({ stage }: { stage: Stage }) => (
  <span
    className={`${box} ${stage === "completed" ? "bg-good text-white" : stage === "proof" ? "bg-accent text-white" : stage === "quote" ? "border border-[#8b918f]" : "bg-ink text-white"}`}
  >
    {STAGE_NAME[stage]}
  </span>
);
export const FilesTag = ({ status }: { status: Order["files_status"] }) => (
  <span
    className={`font-semibold ${status === "ready" ? "text-good" : status === "failed" ? "text-accent-dark" : "text-muted"}`}
  >
    <span aria-hidden>{{ ready: "✓", failed: "✕", locked: "–", generating: "…" }[status]} </span>
    {FILES_NAME[status]}
  </span>
);
export function Pipeline({ stage }: { stage: Stage }) {
  const at = STAGES.indexOf(stage);
  return (
    <ol className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" aria-label="Progress">
      {STAGES.map((s, i) => (
        <li
          key={s}
          aria-current={i === at ? "step" : undefined}
          className={`border-t-4 pt-1.5 text-sm font-semibold ${i < at ? "border-ink" : i === at ? "border-accent text-accent-dark" : "border-line text-muted"}`}
        >
          {STAGE_NAME[s]}
        </li>
      ))}
    </ol>
  );
}
export const when = (d: string) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  });
export const day = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/London",
  });

/* eslint-disable @next/next/no-img-element */
import type { Proof } from "@/server/services/orders";
import { PROOF_NAME, when } from "@/components/ui/status";
export interface ProofEvent {
  id: number;
  version: number;
  action: string;
  actor_name: string;
  note: string | null;
  created_at: string;
}
const ACTION: Record<string, string> = {
  submitted: "sent",
  approved: "approved",
  changes_requested: "asked for changes to",
  reopened: "reopened",
};
export const ProofImage = ({ p, className = "" }: { p: Proof; className?: string }) => (
  <div className="grid place-items-center bg-tint p-8 sm:p-12">
    <img
      src={`/api/v1/proofs/${p.id}/preview`}
      alt={`Proof version ${p.version}`}
      className={`art max-h-[60dvh] max-w-full ${className}`}
    />
  </div>
);
export function ProofHistory({ proofs, events }: { proofs: Proof[]; events: ProofEvent[] }) {
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <h3 className="mb-3 text-xl">Versions</h3>
        <ul>
          {proofs.map((p) => (
            <li key={p.id} className="flex items-center gap-4 border-t border-line py-3">
              <a
                href={`/api/v1/proofs/${p.id}/preview`}
                target="_blank"
                className="grid size-16 shrink-0 place-items-center bg-tint p-1"
              >
                <img
                  src={`/api/v1/proofs/${p.id}/preview`}
                  alt={`Open v${p.version}`}
                  loading="lazy"
                  className="max-h-full max-w-full"
                />
              </a>
              <div>
                <strong>v{p.version}</strong>{" "}
                <span className={p.status === "approved" ? "font-semibold text-good" : ""}>
                  {PROOF_NAME[p.status]}
                </span>
                <p className="text-sm text-muted">{when(p.created_at)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-3 text-xl">Approval log</h3>
        <ol>
          {events.map((e) => (
            <li key={e.id} className="border-t border-line py-3">
              <strong>{e.actor_name}</strong> {ACTION[e.action]} <strong>v{e.version}</strong>
              {e.note && <p className="my-1 border-l-2 border-line pl-3">{e.note}</p>}
              <p className="text-sm text-muted">{when(e.created_at)}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
export function Spec({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl>
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6 border-t border-line py-2">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 text-right font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

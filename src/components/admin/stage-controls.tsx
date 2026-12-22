"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Stage } from "@/core/types";
import { api } from "@/lib/api-client";
/** The manual moves open to staff at each stage. The rest of the pipeline moves on payment and proof decisions. */
const MOVES: Partial<
  Record<Stage, { to: Stage; label: string; note?: string; primary?: boolean }[]>
> = {
  quote: [
    {
      to: "order",
      label: "Record offline payment",
      note: "Payment reference, such as a bank transfer number",
      primary: true,
    },
  ],
  production: [
    { to: "completed", label: "Mark as completed", primary: true },
    {
      to: "artwork",
      label: "Reopen artwork",
      note: "Tell the customer what needs correcting. This withdraws their approval and locks the files.",
    },
  ],
  completed: [{ to: "production", label: "Return to production" }],
};
export function StageControls({
  id,
  stage,
  filesReady,
}: {
  id: string;
  stage: Stage;
  filesReady: boolean;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const move = async (m: { to: Stage; note?: string }) => {
    const note = m.note ? window.prompt(m.note) : "";
    if (note === null) return;
    setBusy(m.to);
    setError("");
    try {
      await api(`/admin/orders/${id}`, { action: "move", to: m.to, note }, "PATCH");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy("");
  };
  const waiting = {
    order: "Next: create the first proof.",
    artwork: "Next: submit a revised proof.",
    proof: "Next: the customer approves the proof.",
  }[stage as string];
  return (
    <div className="grid gap-3">
      {waiting && <p>{waiting}</p>}
      <div className="flex flex-wrap gap-2">
        {MOVES[stage]?.map((m) => (
          <button
            key={m.to}
            className={`btn ${m.primary ? "btn-primary" : ""}`}
            disabled={!!busy || (m.to === "completed" && !filesReady)}
            onClick={() => move(m)}
          >
            {busy === m.to ? "Updating…" : m.label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="font-semibold text-accent-dark">
          {error}
        </p>
      )}
    </div>
  );
}

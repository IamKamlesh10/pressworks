"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
export function ProofDecision({
  proofId,
  version,
  editHref,
}: {
  proofId: string;
  version: number;
  editHref: string;
}) {
  const router = useRouter(),
    [asking, setAsking] = useState(false),
    [checked, setChecked] = useState(false),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const send = async (approve: boolean) => {
    setBusy(true);
    setError("");
    try {
      await api(`/proofs/${proofId}/decision`, { approve, note: approve ? "" : note });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-4">
      {asking ? (
        <>
          <div>
            <label className="label" htmlFor="note">
              What should we change?
            </label>
            <textarea
              id="note"
              className="field"
              rows={4}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="btn btn-primary"
              disabled={busy || !note.trim()}
              onClick={() => send(false)}
            >
              {busy ? "Sending…" : "Send changes"}
            </button>
            <button className="btn" disabled={busy} onClick={() => setAsking(false)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 size-5 accent-accent"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <span>
              I have checked the spelling, layout and size. Please print this exactly as shown.
            </span>
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              className="btn btn-primary"
              disabled={!checked || busy}
              onClick={() => send(true)}
            >
              {busy ? "Approving…" : `Approve v${version}`}
            </button>
            <button className="btn" disabled={busy} onClick={() => setAsking(true)}>
              Request changes
            </button>
            <a className="btn" href={editHref}>
              Edit it myself
            </a>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="font-semibold text-accent-dark">
          {error}
        </p>
      )}
    </div>
  );
}

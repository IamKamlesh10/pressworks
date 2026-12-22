"use client";
import { PriceBox } from "@/components/studio/configurator";
import type { PanelProps } from "../panel-props";

/** Price, problems and the buttons that move the job on. */
export function ActionBar({ props, editor, actions }: PanelProps) {
  const { product: p, revise } = props,
    { scene, design, config, csv, configErrors, blocked } = editor,
    { msg, busy, save, submit, saveTemplate } = actions;
  const price = csv ? { ...config, quantity: csv.rows.length, variableData: true } : config;
  return (
    <div className="z-10 grid gap-3 border-t border-ink bg-sheet p-5 lg:sticky lg:bottom-0">
      {scene && scene.issues.length > 0 && !(design.elements.length === 0) && (
        <p role="alert" className="text-sm font-semibold text-accent-dark">
          {scene.issues[0].message}
        </p>
      )}
      {msg && (
        <p
          role={msg.kind === "error" ? "alert" : "status"}
          className={`text-sm font-semibold ${msg.kind === "error" ? "text-accent-dark" : "text-good"}`}
        >
          {msg.text}{" "}
          {!props.signedIn && msg.text.startsWith("Sign in") && (
            <a
              className="link"
              href={`/login?next=${encodeURIComponent(`/studio/${p.slug}?resume=1`)}`}
            >
              Sign in
            </a>
          )}
        </p>
      )}
      {!revise && <PriceBox product={p} config={price} />}
      <div className="flex gap-2">
        {!revise && (
          <button
            type="button"
            className="btn"
            disabled={!!busy || configErrors.length > 0}
            onClick={save}
          >
            {busy === "save" ? "Saving…" : "Save"}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary flex-1"
          disabled={blocked || !!busy}
          onClick={submit}
        >
          {revise
            ? busy === "submit"
              ? "Making the proof…"
              : "Submit new proof"
            : "Continue to checkout"}
        </button>
      </div>
      {props.isAdmin && !revise && (
        <button
          type="button"
          className="link justify-self-start text-sm"
          disabled={blocked || !!busy}
          onClick={saveTemplate}
        >
          Publish as template
        </button>
      )}
    </div>
  );
}

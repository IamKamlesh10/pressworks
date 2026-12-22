"use client";
/* eslint-disable @next/next/no-img-element */
import type { PanelProps } from "../panel-props";
import { Canvas } from "./canvas";

/** The left side of the studio: toolbar, artwork and the row browser. */
export function ArtworkView({ props, editor, actions }: PanelProps) {
  const { product: p, revise } = props;
  const { design, scene, fonts, preview, proof, setProof, select, configErrors } = editor,
    { undo, redo, canUndo, canRedo, width, height, csv, keys, rowIndex, setRowIndex } = editor,
    { busy, showPreview } = actions;
  return (
    <section
      aria-label="Artwork"
      className="flex min-w-0 flex-col bg-tint lg:sticky lg:top-0 lg:h-dvh"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-sheet px-4 py-2">
        <h1 className="mr-auto text-xl">{revise ? `Artwork for ${revise.number}` : p.name}</h1>
        <button type="button" className="btn btn-sm" onClick={undo} disabled={!canUndo}>
          Undo
        </button>
        <button type="button" className="btn btn-sm" onClick={redo} disabled={!canRedo}>
          Redo
        </button>
        <button
          type="button"
          className={`btn btn-sm ${proof ? "border-accent bg-accent text-white" : ""}`}
          aria-pressed={proof}
          onClick={() => {
            setProof(!proof);
            select(null);
          }}
        >
          {proof ? "Back to editing" : "Proof view"}
        </button>
      </div>
      <div className="relative grid min-h-[46dvh] flex-1 place-items-center overflow-hidden p-2 sm:p-6">
        {design.upload ? (
          preview ? (
            <img
              src={preview.image}
              alt="Proof of your uploaded artwork"
              className="art max-h-[70dvh] max-w-full"
            />
          ) : (
            <div className="max-w-sm text-center">
              <p className="font-semibold">{design.upload.name}</p>
              <p className="mb-4 text-muted">
                {busy === "upload" ? "Checking and rendering your file…" : "Uploaded artwork"}
              </p>
              {busy !== "upload" && !(revise && props.isAdmin) && (
                <button
                  type="button"
                  className="btn"
                  disabled={!!busy || configErrors.length > 0}
                  onClick={showPreview}
                >
                  {busy === "preview" ? "Rendering…" : "Show preview"}
                </button>
              )}
            </div>
          )
        ) : fonts.failed ? (
          <div className="text-center">
            <p className="mb-3">The typefaces did not load.</p>
            <button className="btn" onClick={fonts.retry}>
              Try again
            </button>
          </div>
        ) : !scene ? (
          <p className="text-muted">Loading typefaces…</p>
        ) : (
          <Canvas props={props} editor={editor} scene={scene} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line bg-sheet px-4 py-2 text-sm">
        <span className="tabular-nums">
          {width} × {height} mm
        </span>
        {!proof && !design.upload && (
          <span className="flex items-center gap-2">
            <span aria-hidden className="w-6 border-t-2 border-dashed border-danger" /> Print area.
            Items stay inside it.
          </span>
        )}
        {csv && keys.length > 0 && (
          <span className="ml-auto flex items-center gap-2">
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Previous row"
              onClick={() => setRowIndex((i) => (i - 1 + csv.rows.length) % csv.rows.length)}
            >
              ‹
            </button>
            <span className="tabular-nums">
              Row {rowIndex + 1} of {csv.rows.length}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Next row"
              onClick={() => setRowIndex((i) => (i + 1) % csv.rows.length)}
            >
              ›
            </button>
          </span>
        )}
      </div>
    </section>
  );
}

"use client";
import { COLOURS, EMPTY_DESIGN, newId } from "../constants";
import { ColourField } from "../fields/colour-field";
import type { PanelProps } from "../panel-props";
import { Inspector } from "./inspector";

/** The Design tab: add items, then edit the selected one or choose a background and template. */
export function DesignPanel(panel: PanelProps) {
  const { product: p, templates } = panel.props,
    { design, selected, commit, setPreview, change, remove, reorder, select } = panel.editor;
  if (design.upload)
    return (
      <div>
        <p className="mb-3">
          You are using an uploaded file, <strong>{design.upload.name}</strong>.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            commit(EMPTY_DESIGN);
            setPreview(null);
          }}
        >
          Design from scratch instead
        </button>
      </div>
    );
  return (
    <>
      <AddItems {...panel} />
      {selected ? (
        <Inspector
          key={selected.id}
          e={selected}
          palette={p.print.palette}
          variable={p.spec.variableData}
          change={(f) => change(selected.id, f)}
          remove={() => remove(selected.id)}
          order={(by) => reorder(selected.id, by)}
          close={() => select(null)}
        />
      ) : (
        <>
          {p.print.background && (
            <ColourField
              label="Background"
              value={design.background}
              palette={COLOURS}
              none="No background"
              onChange={(c) => commit((d) => ({ ...d, background: c }))}
            />
          )}

          {design.elements.length > 0 && <ItemList {...panel} />}
          {templates.length > 0 && <TemplateList {...panel} />}
        </>
      )}
    </>
  );
}

function AddItems({ props, editor, actions }: PanelProps) {
  const { product: p } = props,
    { width, height, add } = editor,
    { busy } = actions,
    palette = p.print.palette ?? COLOURS;
  return (
    <div className="grid grid-cols-3 gap-2">
      <button
        type="button"
        className="btn btn-sm"
        onClick={() =>
          add({
            id: newId(),
            type: "text",
            text: "Your text",
            cx: width / 2,
            cy: height / 2,
            w: width * 0.6,
            h: height * 0.2,
            rotation: 0,
            font: "jost-bold",
            color: palette[0],
            align: "center",
            maxPt: Math.max(8, height * 0.45),
            minPt: 5,
            tracking: 0,
            minTracking: -0.04,
          })
        }
      >
        Add text
      </button>
      <button
        type="button"
        className="btn btn-sm"
        onClick={() =>
          add({
            id: newId(),
            type: "shape",
            shape: "rect",
            cx: width / 2,
            cy: height / 2,
            w: width * 0.3,
            h: height * 0.15,
            rotation: 0,
            color: p.print.palette ? palette[0] : "#d0321a",
          })
        }
      >
        Add shape
      </button>
      <label className={`btn btn-sm ${busy === "logo" ? "opacity-50" : ""}`}>
        {busy === "logo" ? "Uploading…" : "Add logo"}
        <input
          type="file"
          className="sr-only"
          accept=".png,.jpg,.jpeg,.svg"
          disabled={!!busy}
          onChange={(e) => {
            actions.addLogo(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

function ItemList({ editor }: PanelProps) {
  const { design, select, setProof } = editor;
  return (
    <div>
      <p className="label">Items, front first</p>
      <ul className="border-t border-line">
        {[...design.elements].reverse().map((e) => (
          <li key={e.id} className="border-b border-line">
            <button
              type="button"
              className="min-h-11 w-full truncate text-left hover:text-accent"
              onClick={() => {
                select(e.id);
                setProof(false);
              }}
            >
              {e.type === "text"
                ? e.text.replace(/\n/g, " ") || "Empty text"
                : e.type === "image"
                  ? "Logo"
                  : e.shape === "rect"
                    ? "Rectangle"
                    : "Ellipse"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TemplateList({ props, editor }: PanelProps) {
  const { templates } = props,
    { applyTemplate } = editor;
  return (
    <div>
      <p className="label">Templates</p>
      <ul className="grid grid-cols-2 gap-3">
        {templates.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              className="tile w-full rounded-2xl border border-line bg-tint p-3 text-sm hover:border-accent"
              onClick={() => applyTemplate(t)}
            >
              <img
                src={`/api/v1/templates/${t.id}/image`}
                alt=""
                className="art mx-auto mb-2 h-20 w-auto max-w-full"
              />
              {t.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

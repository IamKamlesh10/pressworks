"use client";
import { useId } from "react";
import { FONTS } from "@/core/design/fonts";
import { FONT_IDS, type Element, type FontId } from "@/core/types";
import { COLOURS } from "../constants";
import { ColourField } from "../fields/colour-field";
import { NumberField } from "../fields/number-field";

/** Settings for the selected element. */
export function Inspector({
  e,
  palette,
  variable,
  change,
  remove,
  order,
  close,
}: {
  e: Element;
  palette: string[] | null;
  variable: boolean;
  change: (f: (e: Element) => Element) => void;
  remove: () => void;
  order: (d: number) => void;
  close: () => void;
}) {
  const id = useId(),
    Num = ({
      label,
      value,
      on,
      min,
      max,
      step = 1,
    }: {
      label: string;
      value: number;
      on: (n: number) => void;
      min?: number;
      max?: number;
      step?: number;
    }) => NumberField({ id: `${id}${label}`, label, value, on, min, max, step });
  return (
    <div className="grid gap-4 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">
          {e.type === "text" ? "Text" : e.type === "image" ? "Logo" : "Shape"}
        </h2>
        <button type="button" className="link text-sm" onClick={close}>
          Done
        </button>
      </div>
      {e.type === "text" && (
        <>
          <div>
            <label className="label" htmlFor={`${id}t`}>
              Text
            </label>
            <textarea
              id={`${id}t`}
              className="field"
              rows={2}
              maxLength={400}
              value={e.text}
              onChange={(ev) => change((x) => ({ ...x, text: ev.target.value }) as Element)}
            />
            {variable && (
              <button
                type="button"
                className="link mt-1 text-sm"
                onClick={() => {
                  const k = window.prompt("Column name in your CSV", "name")?.trim().toLowerCase();
                  if (k && /^[\w -]+$/.test(k))
                    change((x) => ({ ...x, text: `{{${k}}}` }) as Element);
                }}
              >
                Insert data field
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor={`${id}f`}>
                Font
              </label>
              <select
                id={`${id}f`}
                className="field"
                value={e.font}
                onChange={(ev) =>
                  change((x) => ({ ...x, font: ev.target.value as FontId }) as Element)
                }
              >
                {FONT_IDS.map((f) => (
                  <option key={f} value={f}>
                    {FONTS[f].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor={`${id}a`}>
                Align
              </label>
              <select
                id={`${id}a`}
                className="field"
                value={e.align}
                onChange={(ev) => change((x) => ({ ...x, align: ev.target.value }) as Element)}
              >
                <option value="left">Left</option>
                <option value="center">Centre</option>
                <option value="right">Right</option>
              </select>
            </div>
            {Num({
              label: "Largest size (pt)",
              value: Math.round(e.maxPt),
              min: 3,
              max: 2000,
              on: (n) =>
                change(
                  (x) => ({ ...x, maxPt: n, minPt: Math.min((x as typeof e).minPt, n) }) as Element,
                ),
            })}
            {Num({
              label: "Smallest size (pt)",
              value: Math.round(e.minPt * 10) / 10,
              min: 3,
              max: 2000,
              on: (n) =>
                change(
                  (x) => ({ ...x, minPt: n, maxPt: Math.max((x as typeof e).maxPt, n) }) as Element,
                ),
            })}
            {Num({
              label: "Letter spacing",
              value: Math.round(e.tracking * 100),
              min: -20,
              max: 100,
              on: (n) =>
                change(
                  (x) =>
                    ({
                      ...x,
                      tracking: n / 100,
                      minTracking: Math.min((x as typeof e).minTracking, n / 100),
                    }) as Element,
                ),
            })}
            {Num({
              label: "Tightest spacing",
              value: Math.round(e.minTracking * 100),
              min: -20,
              max: 100,
              on: (n) =>
                change(
                  (x) =>
                    ({
                      ...x,
                      minTracking: n / 100,
                      tracking: Math.max((x as typeof e).tracking, n / 100),
                    }) as Element,
                ),
            })}
          </div>
          <p className="text-sm text-muted">
            Long text closes up, then shrinks to stay in its box, and never goes below the smallest
            size.
          </p>
        </>
      )}
      {e.type === "shape" && (
        <div>
          <label className="label" htmlFor={`${id}s`}>
            Shape
          </label>
          <select
            id={`${id}s`}
            className="field"
            value={e.shape}
            onChange={(ev) => change((x) => ({ ...x, shape: ev.target.value }) as Element)}
          >
            <option value="rect">Rectangle</option>
            <option value="ellipse">Ellipse</option>
          </select>
        </div>
      )}
      {e.type !== "image" && (
        <ColourField
          label="Colour"
          value={e.color}
          palette={palette ?? COLOURS}
          fixed={!!palette}
          onChange={(c) => c && change((x) => ({ ...x, color: c }) as Element)}
        />
      )}
      <div className="grid grid-cols-3 gap-3">
        {Num({
          label: "Width (mm)",
          value: Math.round(e.w * 10) / 10,
          min: 0.5,
          step: 0.5,
          on: (n) =>
            change((x) =>
              x.type === "image" ? { ...x, h: (x.h * n) / x.w, w: n } : { ...x, w: n },
            ),
        })}
        {Num({
          label: "Height (mm)",
          value: Math.round(e.h * 10) / 10,
          min: 0.5,
          step: 0.5,
          on: (n) =>
            change((x) =>
              x.type === "image" ? { ...x, w: (x.w * n) / x.h, h: n } : { ...x, h: n },
            ),
        })}
        {Num({
          label: "Rotation (°)",
          value: Math.round(e.rotation),
          min: -360,
          max: 360,
          on: (n) => change((x) => ({ ...x, rotation: ((n % 360) + 360) % 360 })),
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={() => order(1)}>
          Bring forward
        </button>
        <button type="button" className="btn btn-sm" onClick={() => order(-1)}>
          Send back
        </button>
        <button
          type="button"
          className="btn btn-sm ml-auto border-accent text-accent-dark"
          onClick={remove}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

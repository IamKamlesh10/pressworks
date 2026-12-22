"use client";
import type { Element } from "@/core/types";
import type { useCanvasInput } from "../hooks/use-canvas-input";

/** The outline of an element, with its turn and resize handles when it is selected. */
export function Handles({
  e,
  on,
  bad,
  unit,
  begin,
}: {
  e: Element;
  on: boolean;
  bad: boolean;
  unit: number;
  begin: ReturnType<typeof useCanvasInput>["begin"];
}) {
  return (
    <g transform={`rotate(${e.rotation} ${e.cx} ${e.cy})`}>
      <rect
        data-element={e.id}
        x={e.cx - e.w / 2}
        y={e.cy - e.h / 2}
        width={e.w}
        height={e.h}
        fill="transparent"
        stroke={on ? "#0b5fff" : bad ? "var(--color-danger)" : "none"}
        strokeWidth={unit * (on ? 0.35 : 0.3)}
        style={{ cursor: "move", touchAction: "none" }}
        onPointerDown={(ev) => begin(ev, "move", e)}
      />
      {on && (
        <>
          <line
            x1={e.cx}
            y1={e.cy - e.h / 2}
            x2={e.cx}
            y2={e.cy - e.h / 2 - unit * 4}
            stroke="#0b5fff"
            strokeWidth={unit * 0.3}
          />
          <circle
            data-handle="turn"
            cx={e.cx}
            cy={e.cy - e.h / 2 - unit * 4}
            r={unit * 1.7}
            fill="#fff"
            stroke="#0b5fff"
            strokeWidth={unit * 0.35}
            style={{ cursor: "grab", touchAction: "none" }}
            onPointerDown={(ev) => begin(ev, "turn", e)}
          />
          <rect
            data-handle="size"
            x={e.cx + e.w / 2 - unit * 1.6}
            y={e.cy + e.h / 2 - unit * 1.6}
            width={unit * 3.2}
            height={unit * 3.2}
            fill="#fff"
            stroke="#0b5fff"
            strokeWidth={unit * 0.35}
            style={{ cursor: "nwse-resize", touchAction: "none" }}
            onPointerDown={(ev) => begin(ev, "size", e)}
          />
        </>
      )}
    </g>
  );
}

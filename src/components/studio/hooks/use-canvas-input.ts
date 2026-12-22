"use client";
import { useRef } from "react";
import { constrain, isInside, rotate } from "@/core/design/geometry";
import type { Element } from "@/core/types";
import type { Editor } from "./use-editor";

type Drag = {
  mode: "move" | "size" | "turn";
  id: string;
  start: { x: number; y: number };
  el: Element;
};

/** Moving, resizing and turning elements by pointer, and nudging them with the keyboard. */
export function useCanvasInput(editor: Editor, unit: number) {
  const { area, setDesign, snapshot, select, selected, change, remove, undo, redo } = editor;
  const svg = useRef<SVGSVGElement>(null),
    drag = useRef<Drag | null>(null);

  const point = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse(),
      q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: q.x, y: q.y };
  };
  const begin = (e: React.PointerEvent, mode: Drag["mode"], el: Element) => {
    e.stopPropagation();
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    drag.current = { mode, id: el.id, start: point(e), el };
    snapshot();
    select(el.id);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const q = point(e),
      o = g.el;
    setDesign((d) => ({
      ...d,
      elements: d.elements.map((x) => {
        if (x.id !== g.id) return x;
        if (g.mode === "move")
          return constrain({ ...o, cx: o.cx + q.x - g.start.x, cy: o.cy + q.y - g.start.y }, area);
        if (g.mode === "turn") {
          const a = (Math.atan2(q.y - o.cy, q.x - o.cx) * 180) / Math.PI + 90,
            near = Math.round(a / 45) * 45;
          return constrain(
            { ...o, rotation: ((Math.round(Math.abs(a - near) < 4 ? near : a) % 360) + 360) % 360 },
            area,
          );
        }
        // Resize from the bottom-right handle with the opposite corner fixed. A step that would leave the print area is ignored.
        const c = { x: o.cx, y: o.cy },
          fixed = rotate({ x: o.cx - o.w / 2, y: o.cy - o.h / 2 }, c, o.rotation),
          local = rotate(q, fixed, -o.rotation);
        let w = Math.max(unit * 2, local.x - fixed.x),
          h = Math.max(unit * 1.5, local.y - fixed.y);
        if (o.type === "image") {
          const k = Math.max(w / o.w, h / o.h);
          w = o.w * k;
          h = o.h * k;
        }
        const mid = rotate({ x: fixed.x + w / 2, y: fixed.y + h / 2 }, fixed, o.rotation),
          next = { ...o, w, h, cx: mid.x, cy: mid.y };
        if (next.type === "text" && o.type === "text")
          next.maxPt = Math.min(2000, Math.max(o.minPt, o.maxPt * (h / o.h)));
        return isInside(next, area) ? next : x;
      }),
    }));
  };
  const end = () => {
    drag.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return e.shiftKey ? redo() : undo();
    }
    if (!selected) return;
    const s = e.shiftKey ? 5 : 1,
      by = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (by) {
      e.preventDefault();
      change(selected.id, (x) => ({ ...x, cx: x.cx + by[0], cy: x.cy + by[1] }));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(selected.id);
    } else if (e.key === "Escape") select(null);
  };

  return { svg, begin, onPointerMove, end, onKeyDown };
}

/** Print-area geometry: what counts as inside the printable zone, and how to push an element back into it. */
import type { Element, Shape } from "@/core/types";

export interface Area {
  w: number;
  h: number;
  shape: Shape;
  safeMm: number;
}
export interface Pt {
  x: number;
  y: number;
}
const EPS = 0.02;

export function rotate(p: Pt, c: Pt, deg: number): Pt {
  const r = (deg * Math.PI) / 180,
    cos = Math.cos(r),
    sin = Math.sin(r),
    dx = p.x - c.x,
    dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}
type Box = Pick<Element, "cx" | "cy" | "w" | "h" | "rotation">;
export function corners(e: Box): Pt[] {
  const c = { x: e.cx, y: e.cy };
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sy]) =>
    rotate({ x: e.cx + (sx * e.w) / 2, y: e.cy + (sy * e.h) / 2 }, c, e.rotation),
  );
}
/** `eps` forgives rounding when judging; the search below uses 0 so its answers pass with room to spare. */
export function isInside(e: Box, a: Area, eps = EPS): boolean {
  const s = a.safeMm;
  return corners(e).every((p) => {
    if (a.shape === "ellipse") {
      const rx = a.w / 2 - s,
        ry = a.h / 2 - s;
      return (
        ((p.x - a.w / 2) / rx) ** 2 + ((p.y - a.h / 2) / ry) ** 2 <= 1 + eps / Math.min(rx, ry)
      );
    }
    return p.x >= s - eps && p.x <= a.w - s + eps && p.y >= s - eps && p.y <= a.h - s + eps;
  });
}

/**
 * Returns the nearest legal version of an element. It slides along straight edges, and
 * only shrinks when the element cannot fit at any position.
 */
export function constrain<T extends Box>(e: T, a: Area): T {
  if (isInside(e, a)) return e;
  const centred = { ...e, cx: a.w / 2, cy: a.h / 2 };
  let out = e;
  if (!isInside(centred, a, 0)) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 24; i++) {
      const k = (lo + hi) / 2;
      if (isInside({ ...centred, w: e.w * k, h: e.h * k }, a, 0)) lo = k;
      else hi = k;
    }
    out = { ...e, w: Math.max(0.1, e.w * lo), h: Math.max(0.1, e.h * lo) };
  }
  if (a.shape !== "ellipse") {
    const cs = corners(out),
      xs = cs.map((p) => p.x),
      ys = cs.map((p) => p.y),
      s = a.safeMm;
    const dx = Math.max(0, s - Math.min(...xs)) - Math.max(0, Math.max(...xs) - (a.w - s));
    const dy = Math.max(0, s - Math.min(...ys)) - Math.max(0, Math.max(...ys) - (a.h - s));
    return { ...out, cx: out.cx + dx, cy: out.cy + dy };
  }
  let lo = 0,
    hi = 1; // 0 = centre of the print area (legal), 1 = where it was asked to go
  for (let i = 0; i < 24; i++) {
    const k = (lo + hi) / 2;
    const t = { ...out, cx: a.w / 2 + (e.cx - a.w / 2) * k, cy: a.h / 2 + (e.cy - a.h / 2) * k };
    if (isInside(t, a, 0)) lo = k;
    else hi = k;
  }
  return { ...out, cx: a.w / 2 + (e.cx - a.w / 2) * lo, cy: a.h / 2 + (e.cy - a.h / 2) * lo };
}

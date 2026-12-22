/** Print-readiness score shown against saved designs (our reading of "Score / configuration of saved designs"). */
import type { Scene } from "@/core/design/scene";
import type { Design } from "@/core/types";

export interface Check {
  label: string;
  ok: boolean;
  detail: string;
  weight: number;
}
export interface Score {
  value: number;
  checks: Check[];
}
export type PixelSizes = Record<string, { width: number; height: number } | undefined>;

export const effectiveDpi = (
  px: { width: number; height: number },
  mm: { w: number; h: number },
) => {
  // Images are drawn "contain", so the tighter axis sets the real printed size.
  const scale = Math.min(mm.w / px.width, mm.h / px.height);
  return Math.round(25.4 / scale);
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

export function scoreDesign(
  design: Design,
  scene: Scene,
  targetDpi: number,
  pixels: PixelSizes,
): Score {
  const has = (c: string) => scene.issues.some((i) => i.code === c);
  const images = scene.nodes.flatMap((n) =>
    n.kind === "image" && pixels[n.assetId] ? [effectiveDpi(pixels[n.assetId]!, n)] : [],
  );
  const worst = images.length ? Math.min(...images) : null,
    need = Math.round(targetDpi / 2);
  const faint = design.elements.filter(
    (e) => e.type === "text" && contrast(e.color, design.background ?? "#ffffff") < 2,
  );
  const checks: Check[] = [
    {
      label: "Has artwork",
      ok: !has("empty"),
      detail: has("empty") ? "Nothing to print yet" : "Artwork present",
      weight: 20,
    },
    {
      label: "Inside print area",
      ok: !has("outside"),
      detail: has("outside")
        ? "Something crosses the safe line"
        : "Everything is inside the safe line",
      weight: 25,
    },
    {
      label: "Text fits",
      ok: !has("overflow") && !has("glyph"),
      detail: has("overflow")
        ? "Text is too long for its box"
        : has("glyph")
          ? "Unsupported characters"
          : "All text fits its box",
      weight: 20,
    },
    {
      label: "Printable colours",
      ok: !has("colour") && !has("background"),
      detail:
        has("colour") || has("background")
          ? "Uses a colour this process cannot print"
          : "All colours can be produced",
      weight: 10,
    },
    {
      label: "Image resolution",
      ok: worst === null || worst >= need,
      detail:
        worst === null
          ? "No low-resolution images"
          : `Lowest image is ${worst} dpi (aim for ${need} or more)`,
      weight: 15,
    },
    {
      label: "Legible contrast",
      ok: !faint.length,
      detail: faint.length ? "Some text is close to its background colour" : "Text stands out",
      weight: 10,
    },
  ];
  return { value: checks.reduce((n, c) => n + (c.ok ? c.weight : 0), 0), checks };
}

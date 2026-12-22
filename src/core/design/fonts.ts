import type { Font } from "opentype.js";
import type { FontId } from "@/core/types";

/** Latin first, latin-ext as fallback, so "Łukasz" or "Ngũgĩ" prints rather than failing. */
export const FONTS: Record<FontId, { label: string; files: [string, string] }> = {
  "jost-bold": {
    label: "Jost Bold",
    files: ["jost-latin-700-normal.woff", "jost-latin-ext-700-normal.woff"],
  },
  jost: { label: "Jost", files: ["jost-latin-400-normal.woff", "jost-latin-ext-400-normal.woff"] },
  bebas: {
    label: "Bebas Neue",
    files: ["bebas-neue-latin-400-normal.woff", "bebas-neue-latin-ext-400-normal.woff"],
  },
  archivo: {
    label: "Archivo Black",
    files: ["archivo-black-latin-400-normal.woff", "archivo-black-latin-ext-400-normal.woff"],
  },
  serif: {
    label: "Instrument Serif",
    files: ["instrument-serif-latin-400-normal.woff", "instrument-serif-latin-ext-400-normal.woff"],
  },
  mono: {
    label: "JetBrains Mono",
    files: ["jetbrains-mono-latin-700-normal.woff", "jetbrains-mono-latin-ext-700-normal.woff"],
  },
};
export type FontSet = Record<FontId, Font[]>;

/** `read` is the only environment-specific part: fetch in the browser, fs on the server. */
export async function loadFonts(read: (file: string) => Promise<ArrayBuffer>): Promise<FontSet> {
  const opentype = await import("opentype.js");
  const entries = await Promise.all(
    Object.entries(FONTS).map(
      async ([id, f]) =>
        [id, await Promise.all(f.files.map(async (n) => opentype.parse(await read(n))))] as const,
    ),
  );
  return Object.fromEntries(entries) as unknown as FontSet;
}

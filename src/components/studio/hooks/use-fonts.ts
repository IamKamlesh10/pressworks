"use client";
import { useCallback, useEffect, useState } from "react";
import { loadFonts, type FontSet } from "@/core/design/fonts";

// Shared by every studio on the page, and forgotten after a failure so it can be tried again.
let fontCache: Promise<FontSet> | null = null;
const browserFonts = () =>
  (fontCache ??= loadFonts(async (f) => {
    const r = await fetch(`/fonts/${f}`);
    if (!r.ok) throw new Error("font");
    return r.arrayBuffer();
  }).catch((e) => {
    fontCache = null;
    throw e;
  }));

export function useFonts() {
  const [fonts, setFonts] = useState<FontSet | null>(null),
    [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    browserFonts().then(setFonts, () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  return { fonts, failed, retry: load };
}

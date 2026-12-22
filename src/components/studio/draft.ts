import { validateConfig } from "@/core/orders/pricing";
import { designSchema, type Product } from "@/core/types";
import type { Draft } from "./types";

/** Unfinished work is kept in the browser, so it survives signing in or going back from checkout. */
export const draftKey = (slug: string) => `pressworks-draft-${slug}`;

/** Returns false when the browser blocks storage. */
export function saveDraft(slug: string, draft: Draft) {
  try {
    localStorage.setItem(draftKey(slug), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

/** Reads a draft back, ignoring one that is damaged or no longer allowed for the product. */
export function loadDraft(p: Product): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(p.slug));
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft,
      design = designSchema.safeParse(d.design);
    if (!design.success) return null;
    const quantity = d.csv?.rows.length ?? d.config.quantity;
    if (validateConfig(p.spec, { ...d.config, quantity }).length) return null;
    return { config: d.config, design: design.data, csv: d.csv, pixels: d.pixels ?? {} };
  } catch {
    return null;
  }
}

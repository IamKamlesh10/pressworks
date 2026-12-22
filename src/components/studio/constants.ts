import type { Design } from "@/core/types";

export const EMPTY_DESIGN: Design = { background: null, elements: [], upload: null };
/** Swatches offered wherever a product can print any colour. */
export const COLOURS = [
  "#16181a",
  "#ffffff",
  "#d0321a",
  "#f3a712",
  "#ffd400",
  "#1d6b45",
  "#0b5fff",
  "#14213d",
  "#5b2a86",
];
export const newId = () => Math.random().toString(36).slice(2, 10);

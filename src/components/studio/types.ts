import type { PixelSizes } from "@/core/design/score";
import type { Config, Design, Product, Row } from "@/core/types";

export interface StudioTemplate {
  id: string;
  name: string;
  group: string;
  config: Pick<Config, "widthMm" | "heightMm" | "shape">;
  design: Design;
  sample: Row | null;
}
export interface CsvData {
  name: string;
  text: string;
  rows: Row[];
}
export interface Draft {
  config: Config;
  design: Design;
  csv: CsvData | null;
  pixels: PixelSizes;
}
/** What the server page hands to the studio. */
export interface StudioProps {
  product: Product;
  templates: StudioTemplate[];
  signedIn: boolean;
  isAdmin: boolean;
  initialConfig: Config;
  initialDesign: Design | null;
  initialSample: Row | null;
  pixels?: PixelSizes;
  saved?: { id: string; name: string };
  resume: boolean;
  startUpload: boolean;
  /** Set when revising the artwork of an existing order: size and data are fixed. */
  revise?: {
    orderId: string;
    number: string;
    back: string;
    note: string | null;
    rows: Row[] | null;
  };
}
export type Tab = "design" | "size" | "data" | "upload";

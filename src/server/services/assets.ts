import "server-only";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { HttpError, ok } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";

export const MAX_UPLOAD = 25 * 1024 * 1024;
export type AssetKind = "png" | "jpg" | "svg" | "pdf";
export interface Asset {
  id: string;
  user_id: string;
  name: string;
  path: string;
  kind: AssetKind;
  size_bytes: number;
  width_px: number | null;
  height_px: number | null;
  verified: boolean;
}
export const MIME: Record<AssetKind, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

const EXT: Record<string, AssetKind> = {
  png: "png",
  jpg: "jpg",
  jpeg: "jpg",
  svg: "svg",
  pdf: "pdf",
  ai: "pdf",
};
export function kindFromName(name: string): AssetKind {
  const kind = EXT[name.split(".").pop()?.toLowerCase() ?? ""];
  if (!kind) throw new HttpError(400, "Upload a PDF, SVG, AI, PNG or JPG file.");
  return kind;
}

/** Checks what the file really is, whatever its name says, and measures images. */
export async function inspect(
  bytes: Uint8Array,
  kind: AssetKind,
): Promise<{ width: number | null; height: number | null }> {
  const head = Buffer.from(bytes.subarray(0, 1024));
  if (kind === "pdf") {
    if (!head.includes("%PDF-"))
      throw new HttpError(
        400,
        "This AI or PDF file cannot be read. In Illustrator, save it with “Create PDF Compatible File” ticked.",
      );
    const doc = await PDFDocument.load(bytes, { updateMetadata: false }).catch(() => null);
    if (!doc) throw new HttpError(400, "This PDF is damaged or password protected.");
    return { width: null, height: null };
  }
  if (kind === "svg") {
    const text = Buffer.from(bytes).toString("utf8");
    if (!/<svg[\s>]/i.test(text)) throw new HttpError(400, "This is not a valid SVG file.");
    if (/<!ENTITY/i.test(text))
      throw new HttpError(400, "This SVG uses features we cannot print safely.");
  }
  const meta = await sharp(bytes, { limitInputPixels: 120e6 })
    .metadata()
    .catch(() => null);
  const expected = kind === "jpg" ? "jpeg" : kind;
  if (!meta?.width || !meta.height || meta.format !== expected)
    throw new HttpError(400, `This file is not a readable ${kind.toUpperCase()}.`);
  // Vector sizes are only an aspect ratio, reported large so they never score as low resolution.
  const k = kind === "svg" ? Math.max(1, 6000 / Math.max(meta.width, meta.height)) : 1;
  return { width: Math.round(meta.width * k), height: Math.round(meta.height * k) };
}

export async function loadAssets(ids: string[], ownerId: string): Promise<Map<string, Asset>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const rows = ok(
    await serviceClient()
      .from("assets")
      .select("*")
      .in("id", unique)
      .eq("user_id", ownerId)
      .eq("verified", true),
  ) as Asset[];
  if (rows.length !== unique.length)
    throw new HttpError(400, "One of the images is no longer available. Upload it again.");
  return new Map(rows.map((r) => [r.id, r]));
}
export async function readObject(bucket: string, path: string): Promise<Uint8Array> {
  const { data, error } = await serviceClient().storage.from(bucket).download(path);
  if (error || !data)
    throw new Error(`Storage read failed for ${bucket}/${path}: ${error?.message}`);
  return new Uint8Array(await data.arrayBuffer());
}
export async function writeObject(
  bucket: string,
  path: string,
  bytes: Uint8Array,
  contentType: string,
) {
  const { error } = await serviceClient()
    .storage.from(bucket)
    .upload(path, bytes, { contentType, upsert: true });
  if (error) throw new Error(`Storage write failed for ${bucket}/${path}: ${error.message}`);
}
/** A link that works for one minute, so files are never public. */
export async function signedUrl(bucket: string, path: string, download?: string) {
  const { data, error } = await serviceClient()
    .storage.from(bucket)
    .createSignedUrl(path, 60, download ? { download } : undefined);
  if (error || !data) throw new HttpError(404, "That file is not available.");
  return data.signedUrl;
}

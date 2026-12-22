import { NextResponse } from "next/server";
import {
  inspect,
  MAX_UPLOAD,
  MIME,
  readObject,
  signedUrl,
  type Asset,
} from "@/server/services/assets";
import { requireUser } from "@/server/platform/auth";
import { HttpError, ok, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";

async function find(id: string) {
  const user = await requireUser(),
    a = ok(await serviceClient().from("assets").select("*").eq("id", id).single()) as Asset;
  if (a.user_id !== user.id && user.role !== "admin") throw new HttpError(404, "Not found.");
  return a;
}
export const GET = route<{ id: string }>(async (req, { id }) => {
  const a = await find(id);
  if (new URL(req.url).searchParams.has("download"))
    return NextResponse.redirect(await signedUrl("artwork", a.path, a.name));
  if (a.kind !== "svg")
    return NextResponse.redirect(await signedUrl("artwork", a.path), {
      headers: { "Cache-Control": "private, max-age=50" },
    });
  // Served as a picture only: the policy stops scripts if someone opens the SVG directly.
  return new Response(Buffer.from(await readObject("artwork", a.path)), {
    headers: {
      "Content-Type": MIME.svg,
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      "Cache-Control": "private, max-age=300",
    },
  });
});
/** Step 2 of an upload: checks what actually arrived before anything can use it. */
export const POST = route<{ id: string }>(async (_req, { id }) => {
  const a = await find(id),
    db = serviceClient();
  try {
    const bytes = await readObject("artwork", a.path).catch(() => {
      throw new HttpError(400, "The upload did not finish. Please try again.");
    });
    if (bytes.byteLength > MAX_UPLOAD) throw new HttpError(400, "Files can be up to 25 MB.");
    const size = await inspect(bytes, a.kind);
    ok(
      await db
        .from("assets")
        .update({
          verified: true,
          size_bytes: bytes.byteLength,
          width_px: size.width,
          height_px: size.height,
        })
        .eq("id", id)
        .select("id"),
    );
    return { id, name: a.name, kind: a.kind, ...size };
  } catch (e) {
    await db.storage.from("artwork").remove([a.path]);
    await db.from("assets").delete().eq("id", id);
    throw e;
  }
});

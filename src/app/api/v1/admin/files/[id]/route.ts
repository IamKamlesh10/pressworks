import { NextResponse } from "next/server";
import { signedUrl } from "@/server/assets";
import { requireAdmin } from "@/server/auth";
import { ok, route } from "@/server/http";
import { serviceClient } from "@/server/supabase";
export const GET = route<{ id: string }>(async (_r, { id }) => {
  await requireAdmin();
  const f = ok(await serviceClient().from("print_files").select("*").eq("id", id).single());
  return NextResponse.redirect(await signedUrl("production", f.path, f.name));
});

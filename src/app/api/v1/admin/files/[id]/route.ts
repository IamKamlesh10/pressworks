import { NextResponse } from "next/server";
import { signedUrl } from "@/server/services/assets";
import { requireAdmin } from "@/server/platform/auth";
import { ok, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
export const GET = route<{ id: string }>(async (_r, { id }) => {
  await requireAdmin();
  const f = ok(await serviceClient().from("print_files").select("*").eq("id", id).single());
  return NextResponse.redirect(await signedUrl("production", f.path, f.name));
});

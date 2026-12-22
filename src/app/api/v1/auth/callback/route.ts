import { NextResponse } from "next/server";
import { env } from "@/server/platform/env";
import { route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";

/** Landing point for confirmation and password-reset emails. */
export const GET = route(async (req) => {
  const q = new URL(req.url).searchParams,
    code = q.get("code");
  const { error } = code
    ? await (await userClient()).auth.exchangeCodeForSession(code)
    : { error: true };
  return NextResponse.redirect(
    env.siteUrl + (error ? "/login?expired=1" : q.get("next") === "/reset" ? "/reset" : "/account"),
  );
});

import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { route } from "@/server/http";
import { confirmSession } from "@/server/payments";
export const maxDuration = 300;
export const GET = route(async (req) => {
  const id = await confirmSession(new URL(req.url).searchParams.get("session_id") ?? "");
  return NextResponse.redirect(`${env.siteUrl}${id ? `/account/orders/${id}?placed=1` : "/account"}`);
});

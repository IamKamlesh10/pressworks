import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Keeps the session fresh and turns signed-out visitors away early. Pages and APIs still check permissions themselves. */
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const db = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          for (const c of list) req.cookies.set(c.name, c.value);
          res = NextResponse.next({ request: req });
          for (const c of list) res.cookies.set(c.name, c.value, c.options);
        },
      },
    },
  );
  const { data } = await db.auth.getClaims();
  if (!data && /^\/(account|admin|checkout\/test)/.test(req.nextUrl.pathname)) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return res;
}
export const config = {
  matcher: ["/((?!_next/|fonts/|api/v1/webhooks|api/v1/templates|.*\\.(?:svg|png|ico|woff2?)$).*)"],
};

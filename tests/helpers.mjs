import { createClient } from "@supabase/supabase-js";
export const BASE = process.env.BASE_URL ?? "http://localhost:3000";
export const service = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false },
  });
export const run = Date.now().toString(36),
  PASSWORD = "correct-horse-9";
let failed = 0;
export const check = (name, ok, extra = "") => {
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  ${typeof extra === "string" ? extra : JSON.stringify(extra)}`}`,
  );
  if (!ok) failed++;
};
export const finish = () => {
  console.log(failed ? `\n${failed} failed` : "\nAll passed");
  process.exit(failed ? 1 : 0);
};
/** A signed-in API client with its own cookies. */
export async function person(email, { admin = false, signup = true, name = "Test Person" } = {}) {
  const jar = new Map();
  const call = async (path, body, method = body === undefined ? "GET" : "POST", raw = false) => {
    const r = await fetch(`${BASE}/api/v1${path}`, {
      method,
      redirect: "manual",
      headers: {
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(";"),
        i = kv.indexOf("=");
      if (/max-age=0/i.test(c)) jar.delete(kv.slice(0, i));
      else jar.set(kv.slice(0, i), kv.slice(i + 1));
    }
    if (raw) return r;
    return { status: r.status, data: await r.json().catch(() => null) };
  };
  if (email) {
    const r = signup
      ? await call("/auth/signup", { name, email, password: PASSWORD })
      : await call("/auth/login", { email, password: PASSWORD });
    if (r.status !== 200) throw new Error(`sign in ${email}: ${JSON.stringify(r)}`);
    if (admin) {
      const { error } = await service()
        .from("profiles")
        .update({ role: "admin" })
        .eq("email", email);
      if (error) throw error;
    }
  }
  return { email, call, jar };
}
export const until = async (f, ms = 20000) => {
  const t = Date.now();
  for (;;) {
    const v = await f();
    if (v || Date.now() - t > ms) return v;
    await new Promise((r) => setTimeout(r, 300));
  }
};

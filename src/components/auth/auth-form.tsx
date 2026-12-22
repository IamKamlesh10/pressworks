"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api-client";

type Mode = "login" | "signup" | "forgot" | "reset";
const COPY: Record<Mode, { title: string; button: string; busy: string }> = {
  login: { title: "Sign in", button: "Sign in", busy: "Signing in…" },
  signup: { title: "Create an account", button: "Create account", busy: "Creating your account…" },
  forgot: { title: "Reset your password", button: "Email me a link", busy: "Sending…" },
  reset: { title: "Choose a new password", button: "Save password", busy: "Saving…" },
};
export function AuthForm({ mode, next, notice }: { mode: Mode; next?: string; notice?: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(""),
    c = COPY[mode],
    q = next ? `?next=${encodeURIComponent(next)}` : "";
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{ role?: string; signedIn?: boolean }>(
        `/auth/${mode}`,
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      if (mode === "forgot") setDone("If that address has an account, a reset link is on its way.");
      else if (mode === "signup" && !r.signedIn)
        setDone("Check your email and follow the link to finish creating your account.");
      else {
        window.location.assign(next ?? (r.role === "admin" ? "/admin" : "/account"));
        return;
      }
    } catch (x) {
      setError((x as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="wrap grid place-items-center py-16">
      <div className="w-full max-w-md">
        <h1 className="mb-6 text-5xl">{c.title}</h1>
        {notice && <p className="mb-5 border-l-4 border-ink bg-white p-3">{notice}</p>}
        {done ? (
          <p role="status" className="panel p-5">
            {done}
          </p>
        ) : (
          <form onSubmit={submit} className="panel grid gap-4 p-6">
            {mode === "signup" && (
              <div>
                <label className="label" htmlFor="name">
                  Your name
                </label>
                <input
                  id="name"
                  name="name"
                  className="field"
                  autoComplete="name"
                  required
                  maxLength={120}
                />
              </div>
            )}
            {mode !== "reset" && (
              <div>
                <label className="label" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="field"
                  autoComplete="email"
                  required
                />
              </div>
            )}
            {mode !== "forgot" && (
              <div>
                <label className="label" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className="field"
                  required
                  minLength={mode === "login" ? 1 : 8}
                  maxLength={72}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
                {mode !== "login" && (
                  <p className="mt-1 text-sm text-muted">At least 8 characters.</p>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="font-semibold text-accent-dark">
                {error}
              </p>
            )}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? c.busy : c.button}
            </button>
          </form>
        )}
        <p className="mt-5">
          {mode === "login" ? (
            <>
              <Link className="link" href={`/signup${q}`}>
                Create an account
              </Link>{" "}
              or{" "}
              <Link className="link" href="/forgot">
                reset your password
              </Link>
            </>
          ) : (
            mode !== "reset" && (
              <>
                Already have an account?{" "}
                <Link className="link" href={`/login${q}`}>
                  Sign in
                </Link>
              </>
            )
          )}
        </p>
      </div>
    </div>
  );
}

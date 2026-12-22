"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api-client";

/** A button that calls the API, shows progress, and reports failure next to itself. */
export function ActionButton({
  path,
  body = {},
  method = "POST",
  children,
  busy = "Working…",
  className = "btn",
  go,
  confirm: ask,
}: {
  path: string;
  body?: unknown;
  method?: string;
  children: ReactNode;
  busy?: string;
  className?: string;
  go?: string;
  confirm?: string;
}) {
  const router = useRouter(),
    [state, set] = useState<{ busy: boolean; error?: string }>({ busy: false });
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        className={className}
        disabled={state.busy}
        onClick={async () => {
          if (ask && !window.confirm(ask)) return;
          set({ busy: true });
          try {
            const r = await api<{ payUrl?: string; url?: string }>(path, body, method),
              to = r.payUrl ?? r.url ?? go;
            if (to?.startsWith("http")) {
              window.location.assign(to);
              return;
            }
            if (to) router.push(to);
            router.refresh();
            set({ busy: false });
          } catch (e) {
            set({ busy: false, error: (e as Error).message });
          }
        }}
      >
        {state.busy ? busy : children}
      </button>
      {state.error && (
        <span role="alert" className="max-w-xs text-sm text-accent-dark">
          {state.error}
        </span>
      )}
    </span>
  );
}
export function SignOut() {
  return (
    <button
      type="button"
      className="py-3 text-[.95rem] font-semibold hover:text-accent"
      onClick={async () => {
        await api("/auth/logout", {}).catch(() => {});
        window.location.assign("/");
      }}
    >
      Sign out
    </button>
  );
}
/** Refreshes the page while the server is still making something. */
export { AutoRefresh } from "@/components/ui/auto-refresh";

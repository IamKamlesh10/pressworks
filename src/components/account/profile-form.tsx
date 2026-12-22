"use client";
import { useState } from "react";
import { api } from "@/lib/api-client";
import type { Address } from "@/server/platform/auth";
export function ProfileForm({
  me,
}: {
  me: { full_name: string; company: string; phone: string; address: Address };
}) {
  const [state, set] = useState<{ busy?: boolean; ok?: boolean; error?: string }>({});
  const F = (k: string, l: string, v = "", max = 120) => (
    <div>
      <label className="label" htmlFor={k}>
        {l}
      </label>
      <input
        id={k}
        name={k}
        defaultValue={v}
        maxLength={max}
        className="field"
        required={k === "full_name"}
      />
    </div>
  );
  return (
    <form
      className="panel grid max-w-xl gap-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        set({ busy: true });
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        try {
          await api(
            "/me",
            {
              full_name: f.full_name,
              company: f.company,
              phone: f.phone,
              address: { line1: f.line1, line2: f.line2, city: f.city, postcode: f.postcode },
            },
            "PATCH",
          );
          set({ ok: true });
        } catch (x) {
          set({ error: (x as Error).message });
        }
      }}
    >
      {F("full_name", "Name", me.full_name)}
      {F("company", "Company", me.company)}
      {F("phone", "Phone", me.phone, 30)}
      {F("line1", "Address", me.address.line1)}
      {F("line2", "Address line 2", me.address.line2)}
      <div className="grid grid-cols-2 gap-4">
        {F("city", "Town or city", me.address.city, 80)}
        {F("postcode", "Postcode", me.address.postcode, 10)}
      </div>
      {state.error && (
        <p role="alert" className="font-semibold text-accent-dark">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="font-semibold text-good">
          Profile saved.
        </p>
      )}
      <button className="btn btn-primary" disabled={state.busy}>
        {state.busy ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

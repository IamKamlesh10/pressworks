import Link from "next/link";
import { ActionButton } from "@/components/ui/actions";
import { day } from "@/components/ui/status";
import { currentUser, type Profile } from "@/server/platform/auth";
import { ok } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";
export default async function Users({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const f = await searchParams,
    me = (await currentUser())!,
    page = Math.max(1, Math.floor(Number(f.page)) || 1),
    term = f.q
      ?.trim()
      .replace(/[^\p{L}\p{N}@._+' -]/gu, "")
      .slice(0, 80);
  let q = (await userClient()).from("profiles").select("*, orders(count)", { count: "exact" });
  if (term)
    q = q.or(["email", "full_name", "company"].map((c) => `${c}.ilike."%${term}%"`).join(","));
  const res = await q
      .order("created_at", { ascending: false })
      .range((page - 1) * 50, page * 50 - 1),
    users = (res.error?.code === "PGRST103" ? [] : ok(res)) as (Profile & {
      orders: { count: number }[];
    })[],
    total = res.count ?? 0;
  return (
    <div className="wrap py-8">
      <h1 className="mb-6 text-4xl">Users</h1>
      <form className="mb-5 flex max-w-md items-end gap-3">
        <div className="flex-1">
          <label className="label" htmlFor="q">
            Name, email or company
          </label>
          <input id="q" name="q" type="search" className="field" defaultValue={f.q} />
        </div>
        <button className="btn btn-primary">Search</button>
      </form>
      {users.length ? (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="eyebrow border-b border-line text-muted [&_th]:font-normal">
              <tr>
                {["Person", "Company", "Joined", "Orders", "Access", ""].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2.5">
                    {h || <span className="sr-only">Actions</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-line align-top">
                  <td className="px-4 py-3">
                    <strong>{u.full_name || "No name"}</strong>
                    <span className="block text-sm text-muted">{u.email}</span>
                  </td>
                  <td className="px-4 py-3">{u.company}</td>
                  <td className="whitespace-nowrap px-4 py-3">{day(u.created_at)}</td>
                  <td className="px-4 py-3">
                    <Link className="link" href={`/admin?q=${encodeURIComponent(u.email)}`}>
                      {u.orders[0]?.count ?? 0}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {u.suspended ? (
                      <strong className="text-danger">Suspended</strong>
                    ) : u.role === "admin" ? (
                      <strong>Administrator</strong>
                    ) : (
                      "Customer"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.id === me.id ? (
                      <span className="text-sm text-muted">This is you</span>
                    ) : (
                      <div className="flex flex-wrap justify-end gap-2">
                        <ActionButton
                          className="btn btn-sm"
                          method="PATCH"
                          path={`/admin/users/${u.id}`}
                          body={{ role: u.role === "admin" ? "customer" : "admin" }}
                          confirm={
                            u.role === "admin"
                              ? `Remove administrator access from ${u.email}?`
                              : `Give ${u.email} full access to every order and customer?`
                          }
                        >
                          {u.role === "admin" ? "Remove admin" : "Make admin"}
                        </ActionButton>
                        <ActionButton
                          className="btn btn-sm"
                          method="PATCH"
                          path={`/admin/users/${u.id}`}
                          body={{ suspended: !u.suspended }}
                          confirm={
                            u.suspended
                              ? undefined
                              : `Suspend ${u.email}? They will not be able to sign in.`
                          }
                        >
                          {u.suspended ? "Restore" : "Suspend"}
                        </ActionButton>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="panel p-7">Nobody matches that search.</p>
      )}
      {total > 50 && (
        <nav className="mt-5 flex items-center gap-4" aria-label="Pages">
          {[page - 1, page + 1].map(
            (n, i) =>
              n > 0 &&
              (n - 1) * 50 < total && (
                <Link
                  key={n}
                  className="btn btn-sm"
                  href={`/admin/users?${new URLSearchParams({ q: f.q ?? "", page: String(n) })}`}
                >
                  {i ? "Next" : "Previous"}
                </Link>
              ),
          )}
        </nav>
      )}
    </div>
  );
}

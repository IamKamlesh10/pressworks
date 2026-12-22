import Link from "next/link";
import { when } from "@/components/ui/status";
import { ok } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";
const STATUS: Record<string, string> = {
  sent: "Sent",
  failed: "Failed",
  not_configured: "Recorded only, email is not set up",
};
export default async function Emails() {
  const list = ok(
    await (
      await userClient()
    )
      .from("email_log")
      .select("*")
      .order("id", { ascending: false })
      .limit(100),
  );
  return (
    <div className="wrap py-8">
      <h1 className="mb-2 text-5xl">Emails</h1>
      <p className="mb-6 text-muted">The latest 100 notifications to customers.</p>
      {list.length ? (
        <ul className="panel px-5">
          {list.map((m) => (
            <li key={m.id} className="border-b border-line py-3 last:border-0">
              <details>
                <summary>
                  <strong>{m.subject}</strong>{" "}
                  <span className="text-muted">
                    to {m.recipient}, {when(m.created_at)}.
                  </span>{" "}
                  <span className={m.status === "failed" ? "font-semibold text-accent-dark" : ""}>
                    {STATUS[m.status]}
                  </span>
                </summary>
                <p className="mt-2 whitespace-pre-line border-l-2 border-line pl-4">{m.body}</p>
                {m.error && <p className="mt-2 text-accent-dark">{m.error}</p>}
                {m.order_id && (
                  <Link
                    className="link mt-2 inline-block text-sm"
                    href={`/admin/orders/${m.order_id}`}
                  >
                    Open job
                  </Link>
                )}
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel p-7">No emails yet.</p>
      )}
    </div>
  );
}

import "server-only";
import { createTransport } from "nodemailer";
import { env } from "@/server/platform/env";
import { serviceClient } from "@/server/platform/supabase";

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Sends and records a notification. Never throws: a mail problem must not undo an order. */
export async function notify(m: {
  orderId: string;
  to: string;
  subject: string;
  lines: string[];
  link?: { label: string; path: string };
}) {
  const url = m.link && env.siteUrl + m.link.path,
    body = [...m.lines, ...(url ? [`${m.link!.label}: ${url}`] : [])].join("\n\n");
  let status: "sent" | "failed" | "not_configured" = "not_configured",
    error: string | null = null;
  if (env.smtpUrl) {
    try {
      const html = `<div style="font:16px/1.5 'Plus Jakarta Sans',Helvetica,Arial,sans-serif;color:#14182a;max-width:520px"><p style="font-weight:700">Pressworks</p>${m.lines.map((l) => `<p>${esc(l)}</p>`).join("")}${url ? `<p><a href="${esc(url)}" style="display:inline-block;border-radius:4px;background:#2f4a9c;color:#fff;padding:12px 20px;text-decoration:none;font-weight:700">${esc(m.link!.label)}</a></p>` : ""}</div>`;
      await createTransport(env.smtpUrl, {
        connectionTimeout: 8000,
        socketTimeout: 10000,
      } as object).sendMail({
        from: env.emailFrom,
        to: m.to,
        subject: m.subject,
        text: body,
        html,
      });
      status = "sent";
    } catch (e) {
      status = "failed";
      error = (e as Error).message.slice(0, 300);
    }
  }
  const { error: dbError } = await serviceClient()
    .from("email_log")
    .insert({ order_id: m.orderId, recipient: m.to, subject: m.subject, body, status, error });
  if (dbError) console.error("email_log", dbError.message);
}

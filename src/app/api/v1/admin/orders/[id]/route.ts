import { after } from "next/server";
import { z } from "zod";
import { STAGES } from "@/core/types";
import { requireAdmin } from "@/server/platform/auth";
import { HttpError, ok, route } from "@/server/platform/http";
import { generateFiles, getOrder, moveStage } from "@/server/services/orders";
import { serviceClient } from "@/server/platform/supabase";
export const maxDuration = 300;
const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("move"),
    to: z.enum(STAGES),
    note: z.string().trim().max(500).default(""),
  }),
  z.object({ action: z.literal("archive"), archived: z.boolean() }),
  z.object({ action: z.literal("regenerate") }),
]);
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  const admin = await requireAdmin(),
    b = body.parse(await req.json());
  if (b.action === "move") return moveStage(id, b.to, admin, b.note);
  const o = await getOrder(id);
  if (b.action === "archive") {
    if (b.archived && o.stage !== "completed" && o.stage !== "quote")
      throw new HttpError(409, "Only completed jobs and unpaid quotes can be archived.");
    return void ok(
      await serviceClient()
        .from("orders")
        .update({ archived_at: b.archived ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id"),
    );
  }
  if (!o.proofs.some((p) => p.status === "approved"))
    throw new HttpError(409, "Print files stay locked until the proof is approved.");
  ok(
    await serviceClient()
      .from("orders")
      .update({ files_status: "generating", files_error: null })
      .eq("id", id)
      .select("id"),
  );
  after(() => generateFiles(id).catch(() => {}));
});

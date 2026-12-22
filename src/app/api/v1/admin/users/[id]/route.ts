import { z } from "zod";
import { requireAdmin } from "@/server/platform/auth";
import { HttpError, ok, route } from "@/server/platform/http";
import { serviceClient } from "@/server/platform/supabase";
export const PATCH = route<{ id: string }>(async (req, { id }) => {
  const admin = await requireAdmin(),
    b = z
      .object({ role: z.enum(["customer", "admin"]).optional(), suspended: z.boolean().optional() })
      .parse(await req.json());
  if (id === admin.id)
    throw new HttpError(409, "You cannot change your own access. Ask another administrator.");
  const db = serviceClient();
  ok(await db.from("profiles").update(b).eq("id", id).select("id").single());
  if (b.suspended !== undefined) {
    const { error } = await db.auth.admin.updateUserById(id, {
      ban_duration: b.suspended ? "876000h" : "none",
    });
    if (error) throw new Error(error.message);
  }
});

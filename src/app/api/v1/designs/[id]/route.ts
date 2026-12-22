import { requireUser } from "@/server/platform/auth";
import { HttpError, ok, route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";
export const DELETE = route<{ id: string }>(async (_r, { id }) => {
  const u = await requireUser();
  if (
    !ok(
      await (
        await userClient()
      )
        .from("designs")
        .delete()
        .eq("id", id)
        .eq("user_id", u.id)
        .select("id"),
    ).length
  )
    throw new HttpError(404, "Design not found.");
});

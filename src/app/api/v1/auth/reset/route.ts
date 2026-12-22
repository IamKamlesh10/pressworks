import { z } from "zod";
import { requireUser } from "@/server/platform/auth";
import { HttpError, route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";

export const POST = route(async (req) => {
  await requireUser();
  const { password } = z
    .object({ password: z.string().min(8, "Use at least 8 characters for your password.").max(72) })
    .parse(await req.json());
  const { error } = await (await userClient()).auth.updateUser({ password });
  if (error) throw new HttpError(400, error.message);
});

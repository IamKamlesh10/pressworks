import { z } from "zod";
import { env } from "@/server/platform/env";
import { route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";

/** Always succeeds, so it cannot be used to find out who has an account. */
export const POST = route(async (req) => {
  const { email } = z
    .object({ email: z.email("Enter a valid email address.") })
    .parse(await req.json());
  const { error } = await (
    await userClient()
  ).auth.resetPasswordForEmail(email, {
    redirectTo: `${env.siteUrl}/api/v1/auth/callback?next=/reset`,
  });
  if (error) console.error("reset", error.message);
});

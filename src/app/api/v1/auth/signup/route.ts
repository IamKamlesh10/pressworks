import { z } from "zod";
import { env } from "@/server/platform/env";
import { HttpError, route } from "@/server/platform/http";
import { serviceClient, userClient } from "@/server/platform/supabase";

const body = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(120),
  email: z.email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(72),
});
export const POST = route(async (req) => {
  const { name, email, password } = body.parse(await req.json()),
    db = await userClient();
  if (env.autoConfirm) {
    const { error } = await serviceClient().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (error)
      throw new HttpError(
        error.code === "email_exists" ? 409 : 400,
        error.code === "email_exists"
          ? "There is already an account with that email. Sign in instead."
          : error.message,
      );
    const { error: e2 } = await db.auth.signInWithPassword({ email, password });
    if (e2) throw new HttpError(400, e2.message);
    return { signedIn: true };
  }
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { full_name: name }, emailRedirectTo: `${env.siteUrl}/api/v1/auth/callback` },
  });
  if (error) throw new HttpError(400, error.message);
  return { signedIn: !!data.session };
});

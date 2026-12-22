import { z } from "zod";
import { HttpError, route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";

export const POST = route(async (req) => {
  const { email, password } = z
    .object({
      email: z.email("Enter a valid email address."),
      password: z.string().min(1, "Enter your password."),
    })
    .parse(await req.json());
  const db = await userClient(),
    { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error)
    throw new HttpError(
      401,
      error.code === "email_not_confirmed"
        ? "Confirm your email address first. We sent you a link."
        : error.code === "user_banned"
          ? "This account is suspended. Please contact us."
          : "That email and password do not match.",
    );
  const { data: p } = await db
    .from("profiles")
    .select("role, suspended")
    .eq("id", data.user.id)
    .single();
  if (p?.suspended) {
    await db.auth.signOut();
    throw new HttpError(403, "This account is suspended. Please contact us.");
  }
  return { role: p?.role ?? "customer" };
});

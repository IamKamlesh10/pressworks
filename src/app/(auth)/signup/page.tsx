import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { safeNext } from "@/lib/safe-redirect";
export const metadata: Metadata = { title: "Create an account" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string }>;
}) {
  const q = await searchParams,
    next = safeNext(q.next);
  return (
    <AuthForm
      mode="signup"
      next={next}
      notice={
        q.expired
          ? "That link has expired or was already used. Sign in, or ask for a new one."
          : next?.startsWith("/checkout")
            ? "Your design is saved. Create an account to finish your order."
            : undefined
      }
    />
  );
}

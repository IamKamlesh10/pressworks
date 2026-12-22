import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { safeNext } from "@/lib/safe-redirect";
export const metadata: Metadata = { title: "Sign in" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string }>;
}) {
  const q = await searchParams,
    next = safeNext(q.next);
  return (
    <AuthForm
      mode="login"
      next={next}
      notice={
        q.expired
          ? "That link has expired or was already used. Sign in, or ask for a new one."
          : next?.startsWith("/checkout")
            ? "Your design is saved. Sign in to finish your order."
            : undefined
      }
    />
  );
}

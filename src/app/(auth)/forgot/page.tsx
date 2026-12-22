import { AuthForm } from "@/components/auth/auth-form";
export const metadata = { title: "Reset your password" };
export default function Page() {
  return <AuthForm mode="forgot" />;
}

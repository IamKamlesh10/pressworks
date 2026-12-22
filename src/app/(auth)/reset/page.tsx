import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { currentUser } from "@/server/platform/auth";
export const metadata = { title: "Choose a new password" };
export default async function Page() {
  if (!(await currentUser())) redirect("/login?expired=1");
  return <AuthForm mode="reset" />;
}

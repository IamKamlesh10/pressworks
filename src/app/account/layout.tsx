import { redirect } from "next/navigation";
import { currentUser } from "@/server/platform/auth";
export const metadata = { title: "My account" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await currentUser())) redirect("/login?next=/account");
  return children;
}

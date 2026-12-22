import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/server/platform/auth";
export const metadata = { title: "Production" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") notFound();
  return (
    <>
      <nav aria-label="Production" className="bg-ink text-white">
        <div className="wrap flex gap-6 overflow-x-auto">
          {[
            ["/admin", "Jobs"],
            ["/admin/reports", "Reports"],
            ["/admin/products", "Products"],
            ["/admin/users", "Users"],
            ["/admin/emails", "Emails"],
          ].map(([h, l]) => (
            <Link key={h} href={h} className="py-3 font-semibold hover:text-[#ffb3a5]">
              {l}
            </Link>
          ))}
        </div>
      </nav>
      {children}
    </>
  );
}

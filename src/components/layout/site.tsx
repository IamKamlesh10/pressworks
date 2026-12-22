import Link from "next/link";
import { ClosingMessage } from "@/components/layout/closing-message";
import { currentUser } from "@/server/platform/auth";
import { SignOut } from "@/components/ui/actions";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export async function SiteHeader({ dark }: { dark: boolean }) {
  const user = await currentUser();
  const item = "whitespace-nowrap py-2.5 font-head font-medium hover:text-accent";
  return (
    <header className="border-b border-line">
      <div className="wrap flex flex-wrap items-center gap-x-4 sm:gap-x-6 sm:py-3">
        <Link
          href="/"
          className="mr-auto flex items-center gap-2.5 py-3 font-head text-xl font-bold tracking-tight"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={26} height={26} /> Pressworks
        </Link>
        <nav
          aria-label="Main"
          className="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-6 overflow-x-auto border-t border-line px-4 text-[.95rem] sm:order-none sm:mx-0 sm:w-auto sm:rounded-sm sm:border sm:bg-sheet sm:px-6"
        >
          <Link className={item} href="/#products">
            Products
          </Link>
          <Link className={item} href="/gallery">
            Gallery
          </Link>
          {user?.role === "admin" && (
            <Link className={item} href="/admin">
              Production
            </Link>
          )}
          {user && (
            <Link className={item} href="/account">
              My account
            </Link>
          )}
        </nav>
        <ThemeToggle initial={dark} />
        {user ? (
          <SignOut />
        ) : (
          <div className="flex items-center gap-4 text-[.95rem]">
            <Link className={item} href="/login">
              Sign in
            </Link>
            <Link className="btn btn-sm btn-primary hidden sm:inline-flex" href="/signup">
              Create account
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
export const SiteFooter = () => (
  <footer className="mt-24 border-t border-line">
    <ClosingMessage />
    <div className="border-t border-line first:border-t-0">
      <div className="wrap flex flex-wrap justify-between gap-x-10 gap-y-2 py-6 text-sm text-muted">
        <p>© {new Date().getFullYear()} Pressworks · All rights reserved</p>
        <p>Prices include VAT and UK delivery.</p>
      </div>
    </div>
  </footer>
);

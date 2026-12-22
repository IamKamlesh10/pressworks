import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { SiteFooter, SiteHeader } from "@/components/layout/site";
import "./globals.css";

const bricolage = localFont({
  variable: "--font-bricolage",
  display: "swap",
  src: "../../public/fonts/bricolage-grotesque-latin-wght-normal.woff2",
  weight: "200 800",
});
const nunito = localFont({
  variable: "--font-nunito",
  display: "swap",
  src: "../../public/fonts/nunito-sans-latin-wght-normal.woff2",
  weight: "200 1000",
});
export const metadata: Metadata = {
  title: {
    default: "Pressworks: labels, race numbers, stamps and more",
    template: "%s | Pressworks",
  },
  description:
    "Set a size, design it in your browser, approve the proof. Six print workshops under one roof, priced instantly.",
};
const isDark = async () => (await cookies()).get("theme")?.value === "dark";
export const generateViewport = async (): Promise<Viewport> => ({
  themeColor: (await isDark()) ? "#0a0a1a" : "#eff7f6",
});

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = await isDark();
  return (
    <html lang="en-GB" className={`${bricolage.variable} ${nunito.variable} ${dark ? "dark" : ""}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2"
        >
          Skip to content
        </a>
        <SiteHeader dark={dark} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}

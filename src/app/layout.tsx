import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { SiteFooter, SiteHeader } from "@/components/layout/site";
import "./globals.css";

const jakarta = localFont({
  variable: "--font-jakarta",
  display: "swap",
  src: "../../public/fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
});
const newsreader = localFont({
  variable: "--font-newsreader",
  display: "swap",
  src: "../../public/fonts/newsreader-latin-400-italic.woff2",
  weight: "400",
  style: "italic",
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
  themeColor: (await isDark()) ? "#0d1017" : "#f7f6f3",
});

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = await isDark();
  return (
    <html
      lang="en-GB"
      className={`${jakarta.variable} ${newsreader.variable} ${dark ? "dark" : ""}`}
    >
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

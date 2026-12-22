import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { SiteFooter, SiteHeader } from "@/components/layout/site";
import "./globals.css";

const grotesk = localFont({
  variable: "--font-grotesk",
  display: "swap",
  src: [
    {
      path: "../../public/fonts/space-grotesk-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/space-grotesk-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/space-grotesk-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
});
const inter = localFont({
  variable: "--font-inter",
  display: "swap",
  src: [
    { path: "../../public/fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});
const instrument = localFont({
  variable: "--font-instrument",
  display: "swap",
  src: [
    {
      path: "../../public/fonts/instrument-serif-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
});
const jetbrains = localFont({
  variable: "--font-jetbrains",
  display: "swap",
  src: [
    {
      path: "../../public/fonts/jetbrains-mono-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
  ],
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
  themeColor: (await isDark()) ? "#0a0a1a" : "#f5f0e8",
});

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = await isDark();
  return (
    <html
      lang="en-GB"
      className={`${grotesk.variable} ${inter.variable} ${instrument.variable} ${jetbrains.variable} ${dark ? "dark" : ""}`}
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

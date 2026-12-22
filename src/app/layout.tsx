import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteFooter, SiteHeader } from "@/components/layout/site";
import "./globals.css";

const jost = localFont({
  variable: "--font-jost",
  display: "swap",
  src: [
    { path: "../../public/fonts/jost-latin-600-normal.woff2", weight: "600" },
    { path: "../../public/fonts/jost-latin-700-normal.woff2", weight: "700" },
  ],
});
const plex = localFont({
  variable: "--font-plex",
  display: "swap",
  src: [
    { path: "../../public/fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "../../public/fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600" },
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
export const viewport: Viewport = { themeColor: "#eceeec" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${jost.variable} ${plex.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}

import type { NextConfig } from "next";

const config: NextConfig = {
  // Native and WebAssembly packages are loaded from node_modules at runtime, not bundled.
  serverExternalPackages: ["@resvg/resvg-js", "sharp", "@hyzyla/pdfium", "nodemailer"],
  outputFileTracingIncludes: {
    "/**": [
      "./public/fonts/*.woff",
      "./public/fonts/*.ttf",
      "./node_modules/@hyzyla/pdfium/dist/pdfium.wasm",
    ],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};
export default config;

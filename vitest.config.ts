import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: {
    alias: { "@": at("./src"), "server-only": at("./node_modules/server-only/empty.js") },
  },
  test: { include: ["tests/**/*.test.ts"] },
});

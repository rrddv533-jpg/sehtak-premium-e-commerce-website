import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// "server-only" is a build-time guard provided by Next.js, so tests replace it with an empty module.
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)), alias = { "@": at("./src"), "server-only": at("./tests/server-only.ts") };
export default defineConfig({
  test: { projects: [
    { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
    { resolve: { alias }, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: ["tests/integration/setup.ts"], setupFiles: ["tests/integration/env.ts"], fileParallelism: false, testTimeout: 20000, hookTimeout: 60000 } },
  ] },
});

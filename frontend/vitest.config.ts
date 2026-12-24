import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The `@/` alias of tsconfig, so component tests can render components that import with it.
  // `server-only` is resolved by Next itself and has no package: tests get an empty stand-in.
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./vitest.server-only.ts", import.meta.url)),
    },
  },
  test: {
    // Test files share their workers: a worker a file costs more than the tests themselves
    // (7.4 s to 3.2 s, measured 2026-12-24). `vitest.setup.ts` clears the loaded modules
    // before each file; a test that changes a global must put it back.
    isolate: false,
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
  },
});

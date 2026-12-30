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
    // before each file; a test that changes a global other than by the stubs below must put it back.
    isolate: false,
    // Put back before each test what `vi.stubGlobal`, `vi.stubEnv` and `vi.spyOn` replaced, so
    // a test never needs its own `afterEach` for it; `vitest.setup.ts` does the same at the
    // start of each file, which covers the last test of the file before.
    unstubGlobals: true,
    unstubEnvs: true,
    restoreMocks: true,
    environment: "node",
    // The repo tools' tests start processes, slow beside a build: 5 s failed runs that were right (T142).
    testTimeout: 20_000,
    // No test asks for a picture: the address only has to be there, as on a site (T53). A test of
    // the site with none stubs it empty.
    env: { PICTURES_URL: "https://pictures.test" },
    setupFiles: ["./vitest.setup.ts"],
    // `../scripts` holds the repo's own tools: they have no packages of their own.
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs", "../scripts/**/*.test.mjs"],
  },
});

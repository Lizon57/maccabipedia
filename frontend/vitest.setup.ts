import { vi } from "vitest";

// Test files share their workers (`isolate: false` in `vitest.config.ts`), so each file starts
// with no loaded modules: a `vi.mock` then reaches a module an earlier file had already loaded.
vi.resetModules();
// The options in `vitest.config.ts` put stubs back before each test, so the last test of a file
// would leave its stubs to the next file's module-level code and `beforeAll`: put them back here.
vi.unstubAllGlobals();
vi.unstubAllEnvs();
// Fake timers too: left on, a later file in the same worker that waits for real time never ends.
vi.useRealTimers();

// `useRouter` throws outside Next. `bfcacheId` is the same on Back and forward, new on a link.
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: 1 }) }));

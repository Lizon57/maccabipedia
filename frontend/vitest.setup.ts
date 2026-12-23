import { vi } from "vitest";

// `useRouter` throws outside Next. `bfcacheId` is the same on Back and forward, new on a link.
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: 1 }) }));

import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { BUILD_FOLDER_ENV, buildFolder } from "./build-folder.mjs";

const loadConfig = async (folder) => {
  vi.stubEnv(BUILD_FOLDER_ENV, folder);
  vi.resetModules();
  return (await import("../frontend/next.config.ts")).default;
};

it("gives the owner's port Next's own folder, and every other port the second one", async () => {
  expect(buildFolder(3000)).toBe(".next");
  expect(buildFolder("3000")).toBe(".next");
  expect(buildFolder(3100)).toBe(".next-agents");
  expect((await loadConfig(buildFolder(3000))).distDir).toBeUndefined();
  expect((await loadConfig(buildFolder(3100))).distDir).toBe(buildFolder(3100));
});

it("the second server's tsconfig extends ours, so Next never rewrites it", async () => {
  const { typescript } = await loadConfig(buildFolder(3100));
  const file = new URL(`../frontend/${typescript.tsconfigPath}`, import.meta.url);
  const config = JSON.parse(readFileSync(file, "utf8"));
  expect(config.extends).toBe("./tsconfig.json");
  expect(config.include).toContain(`${buildFolder(3100)}/types/**/*.ts`);
  expect(config.include).toContain(`${buildFolder(3100)}/dev/types/**/*.ts`);
});

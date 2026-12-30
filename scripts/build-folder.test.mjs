import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { BUILD_FOLDER_ENV, SITES } from "./build-folder.mjs";

const loadConfig = async (folder) => {
  vi.stubEnv(BUILD_FOLDER_ENV, folder);
  vi.resetModules();
  return (await import("../frontend/next.config.ts")).default;
};

it("no two kinds of server share a port, a build folder or a sample", () => {
  const all = Object.values(SITES).flatMap((site) => Object.values(site));
  expect(new Set(all).size).toBe(all.length);
});

it("the owner's site keeps Next's own folder", async () => {
  expect((await loadConfig(SITES.owner.folder)).distDir).toBeUndefined();
});

it.each(["own", "sample", "check"])(
  "the tsconfig of the server `%s` extends ours, so Next never rewrites it",
  async (kind) => {
    const { folder } = SITES[kind];
    const { distDir, typescript } = await loadConfig(folder);
    expect(distDir).toBe(folder);
    const file = new URL(`../frontend/${typescript.tsconfigPath}`, import.meta.url);
    const config = JSON.parse(readFileSync(file, "utf8"));
    expect(config.extends).toBe("./tsconfig.json");
    expect(config.include).toContain(`${folder}/types/**/*.ts`);
    expect(config.include).toContain(`${folder}/dev/types/**/*.ts`);
  },
);

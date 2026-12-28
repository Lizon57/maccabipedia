import { readdirSync } from "node:fs";
import path from "node:path";

/** Every file under `dir` whose name matches `names`, for the guards that read the source. */
export function walk(dir: string, names: RegExp): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, names));
    else if (names.test(entry.name)) out.push(full);
  }
  return out;
}

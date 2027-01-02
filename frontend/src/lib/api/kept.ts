// The API's good answers, kept in the web server's memory (T18). Not finished pages: the page is
// drawn per request, so nothing freezes and Next's caches stay off (D68).
//
// Used only when the API fails or is not good: it answers a page in a few milliseconds from its own
// memory (D196), so a kept answer is never asked whether it is still current.
import "server-only";
import { headers } from "next/headers";
import { STATE_HEADER } from "./gate";

/** The least recently used answers go first beyond this many bytes (the whole wiki: about 105 MB). */
export const CAP_BYTES = 64 * 1024 * 1024;

export class KeptAnswers {
  constructor(private readonly cap = CAP_BYTES) {}

  private readonly entries = new Map<string, Uint8Array>();
  private size = 0;

  /** The answer as text, and it counts as just used; null: not kept. */
  get(path: string): string | null {
    const bytes = this.entries.get(path);
    if (bytes === undefined) return null;
    this.entries.delete(path);
    this.entries.set(path, bytes);
    return new TextDecoder().decode(bytes);
  }

  set(path: string, text: string): void {
    this.delete(path);
    const bytes = new TextEncoder().encode(text);
    if (bytes.byteLength > this.cap) return;
    this.entries.set(path, bytes);
    this.size += bytes.byteLength;
    for (const oldest of this.entries.keys()) {
      if (this.size <= this.cap) break;
      this.delete(oldest);
    }
  }

  delete(path: string): void {
    this.size -= this.entries.get(path)?.byteLength ?? 0;
    this.entries.delete(path);
  }

  clear(): void {
    this.entries.clear();
    this.size = 0;
  }

  get bytes(): number {
    return this.size;
  }
}

// On `globalThis`, so a second copy of this module in another bundle shares the answers.
const SLOT = Symbol.for("maccabipedia.keptAnswers");
const slots = globalThis as unknown as Record<symbol, KeptAnswers | undefined>;
export const kept: KeptAnswers = slots[SLOT] ?? new KeptAnswers();
slots[SLOT] = kept;

/** What the gate told this request: `ok`, ask the API and keep its answer; `down`, never ask, kept
 * answers only. Null: keep nothing (`next dev`; no gate header; outside a request, as in a test). */
export async function keeping(): Promise<"ok" | "down" | null> {
  if (process.env.NODE_ENV === "development") return null;
  let seen: Headers;
  try {
    seen = await headers();
  } catch {
    return null;
  }
  const state = seen.get(STATE_HEADER);
  if (state === "ok") return "ok";
  return state === "down" || state === "contract" ? "down" : null;
}

/** An address with a query is never kept: endless addresses would push the pages out. */
export const isKeepable = (path: string): boolean => !path.includes("?");

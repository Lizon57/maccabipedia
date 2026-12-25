// The API's good answers, kept in the web server's memory (T18). Not finished pages: the page is
// drawn per request, so nothing freezes and Next's caches stay off (D68).
//
// A kept answer is used while it is of the data version the gate last saw and under 10 minutes
// old (the minutes cover what a version cannot see: a rule fixed in the API's code on the same
// data). When the API fails, or is not good, any kept answer is used, whatever its version or age.
import "server-only";
import { headers } from "next/headers";
import { STATE_HEADER, VERSION_HEADER } from "./gate";

export const MAX_AGE_MS = 10 * 60 * 1000;
/** The least recently used answers go first beyond this many bytes (the whole wiki: about 105 MB). */
export const CAP_BYTES = 64 * 1024 * 1024;

type Entry = { bytes: Uint8Array; version: string; at: number };

/** `ok`: ask the API when nothing kept is current. `down`: never ask, kept answers only. */
export type Keeping = { state: "ok"; version: string } | { state: "down" };

export class KeptAnswers {
  constructor(private readonly cap = CAP_BYTES) {}

  private readonly entries = new Map<string, Entry>();
  private size = 0;

  /** The entry, and it counts as just used. */
  get(path: string): Entry | undefined {
    const entry = this.entries.get(path);
    if (entry === undefined) return undefined;
    this.entries.delete(path);
    this.entries.set(path, entry);
    return entry;
  }

  /** `at` is when the API was asked. An answer asked before the one kept, under another
   * version, is older data that came late: it is dropped. */
  set(path: string, text: string, version: string, at: number): void {
    const held = this.entries.get(path);
    if (held !== undefined && held.version !== version && held.at > at) return;
    this.delete(path);
    const bytes = new TextEncoder().encode(text);
    if (bytes.byteLength > this.cap) return;
    this.entries.set(path, { bytes, version, at });
    this.size += bytes.byteLength;
    for (const [oldest, entry] of this.entries) {
      if (this.size <= this.cap) break;
      this.entries.delete(oldest);
      this.size -= entry.bytes.byteLength;
    }
  }

  delete(path: string): void {
    const entry = this.entries.get(path);
    if (entry === undefined) return;
    this.entries.delete(path);
    this.size -= entry.bytes.byteLength;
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

/** What the gate told this request, or null: keep nothing and ask the API every time (`next dev`,
 * which must show an edited rule; no gate header; outside a request, as in a test). */
export async function keeping(): Promise<Keeping | null> {
  if (process.env.NODE_ENV === "development") return null;
  let seen: Headers;
  try {
    seen = await headers();
  } catch {
    return null;
  }
  const state = seen.get(STATE_HEADER);
  const version = seen.get(VERSION_HEADER);
  if (state === "ok" && version) return { state, version };
  if (state === "down" || state === "contract") return { state: "down" };
  return null;
}

/** The kept answer as text, when it may be used under `mode`: current, or the API is not good. */
export function currentAnswer(path: string, mode: Keeping, now: number): string | null {
  const entry = kept.get(path);
  if (entry === undefined) return null;
  if (mode.state === "ok" && (entry.version !== mode.version || now - entry.at >= MAX_AGE_MS)) {
    return null;
  }
  return new TextDecoder().decode(entry.bytes);
}

/** The kept answer as text whatever its version or age: the API failed, or is not good. */
export function anyAnswer(path: string): string | null {
  const entry = kept.get(path);
  return entry === undefined ? null : new TextDecoder().decode(entry.bytes);
}

/** An address with a query is never kept: endless addresses would push the pages out. */
export const isKeepable = (path: string): boolean => !path.includes("?");

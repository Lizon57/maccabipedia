// The web server's one log line (T62): a JSON object on one line, the same names as the API's
// (`backend/.../api/logs.py`). Always stdout, so stdout is pure JSON; stderr is Next's own.
// No `server-only`: the proxy imports it. Read from `process.env` at each call (tests set it).

export type LogLevel = "debug" | "info" | "warning" | "error";

export type LogFields = {
  request_id?: string | null;
  method?: string;
  path?: string;
  status?: number;
  ms?: number;
  error?: unknown;
  digest?: string;
};

const RANK: Record<LogLevel, number> = { debug: 0, info: 1, warning: 2, error: 3 };

/** Longest path a line holds: a reader chooses it. */
export const MAX_PATH = 300;

/** The path without its query, cut. */
export function cleanPath(url: string): string {
  const cut = url.split(/[?#]/, 1)[0] ?? "";
  return cut.length > MAX_PATH ? cut.slice(0, MAX_PATH) : cut;
}

function threshold(): number {
  const level = process.env.LOG_LEVEL?.trim().toLowerCase();
  return level !== undefined && level in RANK ? RANK[level as LogLevel] : RANK.info;
}

function errorField(error: unknown): { type: string; stack: string } {
  if (error instanceof Error) return { type: error.name, stack: error.stack ?? error.message };
  return { type: typeof error, stack: String(error) };
}

/** `LOG_FORMAT=text`, or nothing set under `next dev`; otherwise JSON. */
function isText(): boolean {
  const format = process.env.LOG_FORMAT?.trim().toLowerCase();
  return format === undefined || format === ""
    ? process.env.NODE_ENV === "development"
    : format === "text";
}

/** One line, to stdout. `event` is a fixed English name; `message` is for a person. */
export function log(level: LogLevel, event: string, message: string, fields: LogFields = {}): void {
  if (RANK[level] < threshold()) return;
  const time = new Date().toISOString();
  const { error, ...rest } = fields;
  if (isText()) {
    console.log(textLine(level, event, message, fields));
    return;
  }
  const line: Record<string, unknown> = { time, level, service: "web", event, message };
  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined && value !== null) line[key] = value;
  }
  if (error !== undefined) line.error = errorField(error);
  console.log(JSON.stringify(line));
}

/** `info request GET /football/seasons/1976-77 200 41ms 3f9c2a1b`; the id is its first 8 characters. */
function textLine(level: LogLevel, event: string, message: string, fields: LogFields): string {
  const id = fields.request_id ? fields.request_id.slice(0, 8) : null;
  const parts: (string | number | null)[] =
    event === "request"
      ? [level, event, fields.method ?? null, fields.path ?? null, fields.status ?? null]
      : [level, event, message.replace(/\p{Cc}/gu, " ")];
  if (event === "request" && fields.ms !== undefined) parts.push(`${fields.ms}ms`);
  if (id !== null) parts.push(id);
  let text = parts.filter((part) => part !== null).join(" ");
  if (fields.error !== undefined) text += `\n${errorField(fields.error).stack}`;
  return text;
}

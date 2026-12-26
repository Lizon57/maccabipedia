// A stand-in for the API in front of the sample's (T18): the web server under test asks it, and a
// test says how it behaves. It passes every call on to the sample API (through the web server
// the dev loop started, which rewrites `/api/*`), counts them, and can be:
//   up        passes calls through
//   stopped   the port refuses connections
//   hung      takes calls and never answers
//   contract  answers health with another contract
//   newdata   answers health with another data version, and every season with a new label
//   failing   health is good and every other call answers 500: the API is up and a page still fails
import http from "node:http";
import type { AddressInfo, Socket } from "node:net";

export type Mode = "up" | "stopped" | "hung" | "contract" | "newdata" | "failing";

export const NEW_LABEL = "9999/00";

export class StandIn {
  /** Calls received since the last `resetCalls`, by path (query included). */
  readonly calls = new Map<string, number>();
  private mode: Mode = "up";
  private server: http.Server | null = null;
  private port = 0;
  private readonly sockets = new Set<Socket>();

  constructor(private readonly upstream: string) {}

  get url(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  async setMode(mode: Mode): Promise<void> {
    this.mode = mode;
    if (mode === "stopped") await this.close();
    else if (this.server === null) await this.listen();
  }

  resetCalls(): void {
    this.calls.clear();
  }

  /** The paths asked since the last reset, other than health. */
  get otherCalls(): string[] {
    return [...this.calls.keys()].filter((path) => path !== "/api/health");
  }

  async listen(): Promise<void> {
    const server = http.createServer((request, response) => {
      void this.handle(request, response);
    });
    server.on("connection", (socket) => {
      this.sockets.add(socket);
      socket.on("close", () => this.sockets.delete(socket));
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.port, "127.0.0.1", resolve);
    });
    this.port = (server.address() as AddressInfo).port;
    this.server = server;
  }

  async close(): Promise<void> {
    const server = this.server;
    this.server = null;
    for (const socket of this.sockets) socket.destroy();
    if (server === null) return;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  private async handle(request: http.IncomingMessage, response: http.ServerResponse) {
    const path = request.url ?? "/";
    this.calls.set(path, (this.calls.get(path) ?? 0) + 1);
    if (this.mode === "hung") return; // the socket is destroyed by `close`
    if (this.mode === "failing" && path !== "/api/health") {
      response.writeHead(500).end();
      return;
    }
    try {
      const answer = await fetch(`${this.upstream}${path}`, {
        headers: { Accept: "application/json" },
      });
      let body = await answer.text();
      if (answer.ok && this.mode === "contract" && path === "/api/health") {
        body = JSON.stringify({ ...JSON.parse(body), openapi_sha256: "0".repeat(64) });
      }
      if (answer.ok && this.mode === "newdata") body = newData(path, body);
      response.writeHead(answer.status, {
        "content-type": answer.headers.get("content-type") ?? "application/json",
      });
      response.end(body);
    } catch {
      response.writeHead(502).end();
    }
  }
}

/** The new data: another version of health, and a new label on every season. */
function newData(path: string, body: string): string {
  if (path === "/api/health") {
    return JSON.stringify({ ...JSON.parse(body), data_version: "new-data" });
  }
  if (/^\/api\/sports\/[a-z]+\/seasons\/\d{4}(-\d{2})?$/.test(path)) {
    const season = JSON.parse(body) as { season: { label: string } };
    season.season.label = NEW_LABEL;
    return JSON.stringify(season);
  }
  return body;
}

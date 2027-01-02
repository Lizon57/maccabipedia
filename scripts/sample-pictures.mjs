// The sample's pictures (T53), served beside the web server for as long as the dev loop runs, so any
// number of browser test runs may share one site (T167).
import { readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listedNames } from "./pictures.mjs";
import worker from "./pictures-worker.mjs";

export const samplePicturesUrl = (webPort) => `http://127.0.0.1:${Number(webPort) + 90}`;

const LIB = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "frontend",
  "src",
  "lib",
);
/** A tiny WebP, 16x9: every picture of the sample. */
const TINY = Buffer.from(
  "UklGRjIAAABXRUJQVlA4ICYAAACQAQCdASoQAAkAAUAmJYgCdLoAA5gA/u4KZ8kj1cx0H4rfUDHoAA==",
  "base64",
);

const readLib = (file) => JSON.parse(readFileSync(path.join(LIB, file), "utf8"));

/** The sha1 the bucket keeps with each synced picture (T141), from the lists. */
function sha1s() {
  const listed = (folder, list) =>
    Object.values(readLib(list)).map(({ file, sha1 }) => [folder + file, sha1]);
  return new Map([
    ...listed("players/profiles/", "player/photos.json"),
    ...listed("seasons/squads/", "season/squad-photos.json"),
  ]);
}

/** The real Worker (T53) on a local port: its bucket has the names of our lists, and a resize gives the
 * picture back. */
export async function servePictures(address) {
  // Read at each request: the server outlives a photo sync, which writes these lists.
  const bucket = () => ({ held: listedNames(), stored: sha1s() });
  const env = {
    BUCKET: {
      get: async (name) => {
        const { held, stored } = bucket();
        return held.has(name)
          ? {
              body: TINY,
              httpMetadata: { contentType: "image/webp" },
              customMetadata: { sha1: stored.get(name) },
            }
          : null;
      },
    },
    IMAGES: {
      input: (body) => ({
        transform: () => ({ output: async () => ({ response: () => new Response(body) }) }),
      }),
    },
  };
  const { hostname, port } = new URL(address);
  const server = http.createServer(async (request, response) => {
    try {
      const answer = await worker.fetch(
        new Request(new URL(request.url, address), { method: request.method }),
        env,
      );
      const body = Buffer.from(await answer.arrayBuffer());
      response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(body);
    } catch (error) {
      // It runs in the dev loop, which one bad address must not end.
      console.error(`[pictures] ${request.url}: ${error.message}`);
      response.writeHead(500).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(port), hostname, resolve);
  });
  return () => {
    server.closeAllConnections();
    server.close();
  };
}

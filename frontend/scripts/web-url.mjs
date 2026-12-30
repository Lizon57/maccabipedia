// Which site the check scripts open (T107). Never the owner's by default: it is a `next dev` that
// went down while a script opened many pages on it (T142).
import { SITES } from "../../scripts/build-folder.mjs";
import { isProductionSite } from "../../scripts/health.mjs";

/** Our own server's; `localhost`, because `next dev` blocks its scripts on 127.0.0.1. */
export const OWN_WEB = `http://localhost:${SITES.own.web}`;
/** The one that is built, for what measures (T167). */
export const BUILT_WEB = `http://localhost:${SITES.check.web}`;

export const webUrl = (env = process.env, site = OWN_WEB) => env.WEB_URL ?? site;

/** How many pages a look at a running site opens at once: one on the owner's port. */
export const pagesAtOnce = (web, most) =>
  Number(new URL(web).port) === SITES.owner.web ? 1 : most;

/** Why `web` cannot be measured, or null. `next dev` is slow and heavy: its numbers say nothing. */
export async function notMeasurable(web) {
  if (await isProductionSite(web)) return null;
  return `${web} is no built site, or does not answer: measure with \`pnpm dev --then speed\` (or \`--then season-size\`, or \`--low-memory\` for a site that stays up).`;
}

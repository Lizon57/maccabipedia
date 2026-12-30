// Which folder a web server of this checkout builds in (T107). Next locks its build folder, so two
// servers need two: the owner's site keeps Next's own, every other port gets the second one. The ports
// of both are here too.
export const OWNER_WEB_PORT = 3000;
export const OWNER_API_PORT = 8000;
/** Every check's and every agent's: the gate, `pnpm dev` with a flag, the check scripts (T152). */
export const CHECK_WEB_PORT = 3100;
export const CHECK_API_PORT = 8100;
/** Read by `next.config.ts`. */
export const BUILD_FOLDER_ENV = "NEXT_BUILD_FOLDER";

export function buildFolder(webPort) {
  return Number(webPort) === OWNER_WEB_PORT ? ".next" : ".next-agents";
}

// Which folder a web server of this checkout builds in (T107). Next locks its build folder, so two
// servers need two: the owner's site keeps Next's own, every other port gets the second one.
export const OWNER_WEB_PORT = 3000;
/** Read by `next.config.ts`. */
export const BUILD_FOLDER_ENV = "NEXT_BUILD_FOLDER";

export function buildFolder(webPort) {
  return Number(webPort) === OWNER_WEB_PORT ? ".next" : ".next-agents";
}

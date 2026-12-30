// The servers of this checkout, by kind: the default ports, the folder the web builds in, and the
// folder in `backend/` of the sample it may serve. Next locks its build folder, so every server that
// may run beside another has its own (T107, T167), with a `tsconfig` of its own (`next.config.ts`).
export const SITES = {
  /** The owner's site: no flag. */
  owner: { web: 3000, api: 8000, folder: ".next" },
  /** An agent's two servers, up for a whole task, `next dev` both: the committed data and the sample. */
  own: { web: 3100, api: 8100, folder: ".next-agents" },
  sample: { web: 3200, api: 8200, folder: ".next-sample", sample: ".sample" },
  /** Whatever builds (`--then`, `--low-memory`, the gate), beside them. A sample is rebuilt at each
   * start, so it has its own: it never rebuilds the one a standing server reads. */
  check: { web: 3300, api: 8300, folder: ".next-checks", sample: ".sample-checks" },
};
/** Read by `next.config.ts` and, with the next one, by the browser tests. */
export const BUILD_FOLDER_ENV = "NEXT_BUILD_FOLDER";
export const SAMPLE_FOLDER_ENV = "SAMPLE_FOLDER";

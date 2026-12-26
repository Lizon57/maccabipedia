// Next's instrumentation hook (T62). Also built for the edge: the Node part is imported only
// when this is the Node runtime.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startRequestLog } = await import("./lib/request-log");
  startRequestLog();
}

export async function onRequestError(
  error: unknown,
  request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logRequestError } = await import("./lib/request-log");
  logRequestError(error, request);
}

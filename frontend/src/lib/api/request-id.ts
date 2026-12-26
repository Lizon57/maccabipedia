// The request ID (T62): made in `proxy.ts`, handed on as a request header, sent to the API, put
// on the page's response. No `server-only`: the proxy imports it.
import { headers } from "next/headers";

export const REQUEST_ID_HEADER = "x-request-id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether `value` is a well-formed UUID: the only shape an ID may have in a log line. */
export function isRequestId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** This request's ID, or null: outside a request (a test, `next build`) or none set. */
export async function currentRequestId(): Promise<string | null> {
  try {
    const value = (await headers()).get(REQUEST_ID_HEADER);
    return isRequestId(value) ? value : null;
  } catch {
    return null;
  }
}

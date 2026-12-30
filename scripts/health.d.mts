// Types for the one function the browser tests (TypeScript) use; the module is plain JS.
export function isProductionSite(baseUrl: string, timeoutMs?: number): Promise<boolean | null>;

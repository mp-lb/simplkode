// Stub for T3 Code's apps/server/src/cloud/serviceProtocol.ts.
// Simplcode has no boot service launcher, so no service state is ever read.
// Grow this only as ported code needs more of the upstream interface.
export const SERVICE_LAUNCHER_CONTEXT_ENV = "T3_SERVICE_LAUNCHER_CONTEXT";
export const SERVICE_STATE_FILE = "service-state.json";
/** Marks a repointed unit whose service still runs the old version; launcher startup clears it. */
export const SERVICE_RESTART_PENDING_FILE = ".restart-pending";

export function compareExactServiceVersions(left: string, right: string): number {
  return left.localeCompare(right, "en", { numeric: true });
}

export function serviceStateActiveVersion(_value: string): string | undefined {
  return undefined;
}

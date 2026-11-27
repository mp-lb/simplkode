// Stub for T3 Code's apps/server/src/cloud/bootService.ts.
// Simplcode installs no boot service, so none is ever found. The unit names
// are T3's, kept so callers read the same files. Grow this only as ported
// code needs more of the upstream interface.
const BOOT_SERVICE_NAME = "t3code";
export const BOOT_SERVICE_UNIT_FILE = `${BOOT_SERVICE_NAME}.service`;
export const BOOT_SERVICE_LAUNCHD_LABEL = "com.t3tools.t3code.service";
export const BOOT_SERVICE_PLIST_FILE = `${BOOT_SERVICE_LAUNCHD_LABEL}.plist`;

/** The base directory a boot service unit runs from; Simplcode owns none. */
export function bootServiceBaseDirOf(_unit: string): string | undefined {
  return undefined;
}

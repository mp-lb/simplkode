// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";

/**
 * Memory in use and in all, in bytes, or null when it can't be read. In
 * use is what isn't available (on Linux, Node counts reclaimable cache as
 * available).
 */
export const readMemory = (): {
  readonly usedBytes: number;
  readonly totalBytes: number;
} | null => {
  try {
    const totalBytes = NodeOS.totalmem();
    const freeBytes = NodeOS.freemem();
    if (!(totalBytes > 0)) return null;
    return { usedBytes: Math.max(0, totalBytes - freeBytes), totalBytes };
  } catch {
    return null;
  }
};

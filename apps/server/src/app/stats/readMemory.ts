// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";

/**
 * System memory for both the toolbar and the session launch queue.
 * On macOS freemem() excludes inactive and purgeable pages, so even an
 * idle Mac can look full. On Linux freemem() already includes reclaimable
 * cache and, unlike process.availableMemory(), ignores process limits.
 */
export const readMemory = (): {
  readonly usedBytes: number;
  readonly totalBytes: number;
} | null => {
  try {
    const totalBytes = NodeOS.totalmem();
    if (!(totalBytes > 0)) return null;
    const availableBytes =
      NodeOS.platform() === "darwin"
        ? process.availableMemory()
        : NodeOS.freemem();
    return { usedBytes: Math.max(0, totalBytes - availableBytes), totalBytes };
  } catch {
    return null;
  }
};

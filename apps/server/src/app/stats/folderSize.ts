// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs/promises";
import * as NodePath from "node:path";

/**
 * The bytes the files in a folder take, all the way down, leaving out the
 * folders in `skip`. Links aren't followed, and anything that can't be read
 * counts as nothing; a missing folder is 0.
 */
export async function folderSize(
  root: string,
  skip: ReadonlySet<string> = new Set(),
): Promise<number> {
  let total = 0;
  const pending = [root];
  while (pending.length > 0) {
    const folder = pending.pop()!;
    if (skip.has(folder)) continue;
    let entries: Array<import("node:fs").Dirent>;
    try {
      entries = await NodeFS.readdir(folder, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = NodePath.join(folder, entry.name);
      if (entry.isDirectory()) pending.push(full);
      else if (entry.isFile()) {
        try {
          total += (await NodeFS.lstat(full)).size;
        } catch {
          // Gone since it was listed.
        }
      }
    }
  }
  return total;
}

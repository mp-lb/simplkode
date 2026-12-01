import { homedir } from "node:os";
import { join, resolve } from "node:path";

/**
 * `path` as an absolute path, with a leading `~` (`~`, `~/…` or `~\…`) taken
 * as the home folder, on every OS.
 */
export function expandHome(path: string, home = homedir()): string {
  if (path === "~") return resolve(home);
  if (path.startsWith("~/") || path.startsWith("~\\"))
    return resolve(join(home, path.slice(2)));
  return resolve(path);
}

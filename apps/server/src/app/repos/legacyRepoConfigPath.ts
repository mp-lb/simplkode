import { join } from "node:path";
import { expandHome } from "./expandHome.ts";

/**
 * Full path to a repo's config from before the rename to simplkode,
 * `<localPath>/.simplcode/config.yaml`. It's read when the current file is
 * missing, and removed when the current one is written.
 */
export function legacyRepoConfigPath(localPath: string): string {
  return join(expandHome(localPath), ".simplcode", "config.yaml");
}

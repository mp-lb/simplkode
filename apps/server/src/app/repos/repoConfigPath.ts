import { join } from "node:path";
import { REPO_CONFIG_RELATIVE_PATH } from "@mp-lb/simplcode-app";
import { expandHome } from "./expandHome.ts";

/** Full path to `<localPath>/.simplcode/config.yaml`, expanding a leading `~`. */
export function repoConfigPath(localPath: string): string {
  return join(expandHome(localPath), REPO_CONFIG_RELATIVE_PATH);
}

import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Where the desktop app's local server keeps its state (`server-runtime.json`
 * and `secrets/`): `<server home>/userdata`. The server home is `server` in
 * Electron's `userData` folder for the app, `simplkode` or (for a dev
 * build) `simplkode dev`, unless `home` names it. An app that hasn't started
 * since the rename still uses the folder's old name, so that's used when
 * only it exists.
 */
export const serverStateDir = (input: {
  readonly home?: string | undefined;
  readonly dev: boolean;
  readonly platform?: NodeJS.Platform;
  readonly env?: NodeJS.ProcessEnv;
  readonly exists?: (path: string) => boolean;
}) => {
  if (input.home) return join(input.home, "userdata");
  const env = input.env ?? process.env;
  const platform = input.platform ?? process.platform;
  const exists = input.exists ?? existsSync;

  const appData =
    platform === "darwin"
      ? join(homedir(), "Library", "Application Support")
      : platform === "win32"
        ? (env.APPDATA ?? join(homedir(), "AppData", "Roaming"))
        : (env.XDG_CONFIG_HOME ?? join(homedir(), ".config"));

  // As `appFolderNames` in packages/core names them (the CLI's NodeNext
  // build can't import core's sources).
  const current = join(appData, input.dev ? "simplkode dev" : "simplkode");
  const legacy = join(appData, input.dev ? "Simplcode Dev" : "Simplcode");
  const folder = !exists(current) && exists(legacy) ? legacy : current;
  return join(folder, "server", "userdata");
};

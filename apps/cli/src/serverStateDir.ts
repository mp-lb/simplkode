import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Where the desktop app's local server keeps its state (`server-runtime.json`
 * and `secrets/`): `<server home>/userdata`. The server home is `server` in
 * Electron's `userData` folder for the app, `Simplcode` or (for a dev
 * build) `Simplcode Dev`, unless `home` names it.
 */
export const serverStateDir = (input: {
  readonly home?: string | undefined;
  readonly dev: boolean;
  readonly platform?: NodeJS.Platform;
  readonly env?: NodeJS.ProcessEnv;
}) => {
  if (input.home) return join(input.home, "userdata");
  const env = input.env ?? process.env;
  const platform = input.platform ?? process.platform;

  const appData =
    platform === "darwin"
      ? join(homedir(), "Library", "Application Support")
      : platform === "win32"
        ? (env.APPDATA ?? join(homedir(), "AppData", "Roaming"))
        : (env.XDG_CONFIG_HOME ?? join(homedir(), ".config"));

  const appName = input.dev ? "Simplcode Dev" : "Simplcode";
  return join(appData, appName, "server", "userdata");
};

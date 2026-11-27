import { accessSync, constants } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

/**
 * Finds a command on PATH. Apps launched from a dock get a minimal PATH, so
 * common per-user install folders are searched too.
 */
export const findExecutable = (
  command: string,
  path = process.env.PATH ?? "",
): string | undefined => {
  const home = homedir();

  const folders = [
    ...path.split(delimiter),
    join(home, ".local/bin"),
    join(home, ".claude/local"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
  ].filter(Boolean);

  const names =
    process.platform === "win32"
      ? [`${command}.exe`, `${command}.cmd`]
      : [command];

  for (const folder of folders)
    for (const name of names) {
      const candidate = join(folder, name);

      try {
        accessSync(candidate, constants.X_OK);
        return candidate;
      } catch {
        // Not here; keep looking.
      }
    }

  return undefined;
};

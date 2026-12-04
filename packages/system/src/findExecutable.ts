import { accessSync, constants, statSync } from "node:fs";
import { delimiter, join } from "node:path";
import * as Effect from "effect/Effect";

const isRunnable = (path: string) => {
  try {
    if (!statSync(path).isFile()) return false;
    if (process.platform !== "win32") accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

/**
 * Where `name` is on the PATH this process has (on Windows, trying each
 * extension in PATHEXT), then in `extraFolders`, or null if it's in none.
 * The server's PATH is the user's login-shell PATH, so this finds what a
 * terminal would.
 */
export const findExecutable = (
  name: string,
  extraFolders: ReadonlyArray<string> = [],
): Effect.Effect<string | null> =>
  Effect.sync(() => {
    const folders = [
      ...(process.env.PATH ?? "").split(delimiter),
      ...extraFolders,
    ].filter((folder) => folder !== "");

    const extensions =
      process.platform === "win32"
        ? ["", ...(process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")]
        : [""];

    for (const folder of folders)
      for (const extension of extensions) {
        const path = join(folder, name + extension);
        if (isRunnable(path)) return path;
      }

    return null;
  });

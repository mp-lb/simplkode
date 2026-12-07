import { existsSync, lstatSync, renameSync, symlinkSync } from "node:fs";

const isRealFolder = (path: string) => {
  try {
    return !lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

/**
 * Moves one of the app's folders from its name before the rename to simplkode
 * (`legacy`) to its current name, and returns the folder to use. Call it
 * before anything opens the folder.
 *
 * - Only the old folder exists: it's renamed to `current`, and a link is left
 *   at the old path so absolute paths saved elsewhere (Git's worktree records,
 *   settings) still resolve.
 * - Both exist: `current` wins, and `warn` says so.
 * - The move fails: the old folder is used as it is, so nothing goes missing.
 */
export const moveLegacyFolder = ({
  legacy,
  current,
  warn,
}: {
  readonly legacy: string;
  readonly current: string;
  readonly warn: (message: string) => void;
}) => {
  if (!isRealFolder(legacy)) return current;

  if (existsSync(current)) {
    warn(`Both ${legacy} and ${current} exist; using ${current}.`);
    return current;
  }

  try {
    renameSync(legacy, current);
  } catch (error) {
    warn(
      `Couldn't move ${legacy} to ${current}, so using it as it is: ${String(error)}`,
    );

    return legacy;
  }

  try {
    symlinkSync(
      current,
      legacy,
      process.platform === "win32" ? "junction" : "dir",
    );
  } catch {
    // Only a convenience for old absolute paths.
  }

  return current;
};

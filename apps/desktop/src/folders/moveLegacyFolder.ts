import {
  existsSync,
  lstatSync,
  readdirSync,
  renameSync,
  rmdirSync,
  symlinkSync,
} from "node:fs";
import { join } from "node:path";

// Moves each of `from`'s entries into `to`, keeping any `to` already has.
// Removes `from` if that emptied it, and says whether it did.
const mergeInto = (from: string, to: string) => {
  for (const entry of readdirSync(from))
    if (!existsSync(join(to, entry)))
      renameSync(join(from, entry), join(to, entry));

  if (readdirSync(from).length > 0) return false;

  rmdirSync(from);

  return true;
};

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
 * - Both exist, but `current` holds none of `ownEntries` (Chromium creates
 *   `userData` before the app's code runs): the old folder's entries move
 *   into it, keeping any `current` already has (those stay behind, so no
 *   link is left).
 * - Both exist otherwise: `current` wins, and `warn` says so.
 * - The move fails: the old folder is used as it is, so nothing goes missing.
 */
export const moveLegacyFolder = ({
  legacy,
  current,
  warn,
  ownEntries = [],
}: {
  readonly legacy: string;
  readonly current: string;
  readonly warn: (message: string) => void;
  readonly ownEntries?: readonly string[];
}) => {
  if (!isRealFolder(legacy)) return current;

  const currentIsFresh =
    ownEntries.length > 0 &&
    !ownEntries.some((entry) => existsSync(join(current, entry)));

  if (existsSync(current) && !currentIsFresh) {
    warn(`Both ${legacy} and ${current} exist; using ${current}.`);
    return current;
  }

  try {
    if (existsSync(current)) {
      if (!mergeInto(legacy, current)) return current;
    } else renameSync(legacy, current);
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

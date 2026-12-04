import { delimiter } from "node:path";
import * as Effect from "effect/Effect";

/**
 * Puts `folder` at the front of this process's PATH, unless it's there
 * already, so a program just installed there can be run before the user's
 * shell profile (which the installer may have changed) is read again.
 */
export const addToPath = (folder: string) =>
  Effect.sync(() => {
    const folders = (process.env.PATH ?? "").split(delimiter);
    if (!folders.includes(folder))
      process.env.PATH = [folder, ...folders].join(delimiter);
  });

import { stat } from "node:fs/promises";
import { join } from "node:path";
import * as Effect from "effect/Effect";

/**
 * What kind of Git folder `folder` is, from its `.git`:
 * - `checkout`: a standard clone, with its own `.git` folder;
 * - `linked`: a worktree or submodule, whose `.git` is a file pointing elsewhere;
 * - `none`: not a Git repo's top folder.
 */
export type CheckoutKind = "checkout" | "linked" | "none";

export const checkoutKind = (folder: string) =>
  Effect.promise(async (): Promise<CheckoutKind> => {
    const git = await stat(join(folder, ".git")).catch(() => null);
    if (!git) return "none";
    return git.isDirectory() ? "checkout" : "linked";
  });

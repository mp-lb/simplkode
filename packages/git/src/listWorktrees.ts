import * as Effect from "effect/Effect";
import { runGit } from "./runGit.ts";

/** A worktree as `git worktree list` reports it. */
export type GitWorktree = {
  readonly path: string;
  /** The commit it has checked out, or null for a bare repo. */
  readonly head: string | null;
  /** Its branch (`main`, not `refs/heads/main`), or null when detached. */
  readonly branch: string | null;
  /** Locked worktrees can't be removed without unlocking. */
  readonly locked: boolean;
  /** Its folder is gone, so only Git's record of it is left. */
  readonly prunable: boolean;
};

const parse = (block: string): GitWorktree | null => {
  const lines = block.split("\n");

  const value = (key: string) =>
    lines
      .find((line) => line === key || line.startsWith(`${key} `))
      ?.slice(key.length + 1) ?? null;

  const path = value("worktree");
  if (!path) return null;
  const branch = value("branch");

  return {
    path,
    head: value("HEAD"),
    branch: branch?.replace(/^refs\/heads\//, "") ?? null,
    locked: lines.some(
      (line) => line === "locked" || line.startsWith("locked "),
    ),
    prunable: lines.some(
      (line) => line === "prunable" || line.startsWith("prunable "),
    ),
  };
};

/**
 * The linked worktrees of the repo checked out at `checkout`, as Git has
 * them registered; the checkout itself (the main worktree) is left out.
 */
export const listWorktrees = (checkout: string) =>
  runGit(["worktree", "list", "--porcelain"], { cwd: checkout }).pipe(
    Effect.map((stdout) =>
      stdout
        .split(/\n\n+/)
        .map((block) => block.trim())
        .filter((block) => block !== "")
        .slice(1)
        .flatMap((block) => parse(block) ?? []),
    ),
  );

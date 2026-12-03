import type { SessionCleanup } from "@mp-lb/simplcode-app";

/** Whether two worktree cleanups of a session stand the same. */
export const sameCleanup = (
  a: SessionCleanup | null,
  b: SessionCleanup | null,
) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.state === b.state &&
    a.problems.length === b.problems.length &&
    a.problems.every((problem, index) => {
      const other = b.problems[index];
      return (
        problem.repoId === other?.repoId &&
        problem.path === other.path &&
        problem.reason === other.reason &&
        problem.message === other.message
      );
    }));

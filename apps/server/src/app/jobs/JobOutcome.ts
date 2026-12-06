import type { CleanupProblem } from "@mp-lb/simplcode-app";

/** How a job's task ended: done when it has no problems and no error. */
export type JobOutcome = {
  readonly problems: ReadonlyArray<CleanupProblem>;
  readonly error: string | null;
};

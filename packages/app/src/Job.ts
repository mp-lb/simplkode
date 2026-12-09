import * as Schema from "effect/Schema";
import { CleanupProblem } from "./CleanupProblem.ts";
import { JobId } from "./JobId.ts";
import { JobTask } from "./JobTask.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/**
 * Work the server does in the background, such as cleaning up after a
 * chat. A job that finishes cleanly stays `done` for a day as history
 * (or until cleared); one that couldn't finish stays `failed` until it's
 * tried again or dismissed.
 */
export const Job = Schema.Struct({
  id: JobId,
  task: JobTask,
  state: Schema.Literals(["running", "failed", "done"]),
  /** When it was started (or last tried again). */
  startedAt: UtcTimestamp,
  /** When it ended, done or failed; null while it runs. */
  finishedAt: Schema.NullOr(UtcTimestamp),
  /** How far it has got, for a job that counts its steps; null otherwise. */
  progress: Schema.NullOr(
    Schema.Struct({ done: Schema.Number, total: Schema.Number }),
  ),
  /** Worktrees it couldn't remove; empty while running. */
  problems: Schema.Array(CleanupProblem),
  /** Why it failed, when it isn't down to `problems`; null otherwise. */
  error: Schema.NullOr(Schema.String),
});
export type Job = typeof Job.Type;

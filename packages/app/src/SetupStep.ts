import * as Schema from "effect/Schema";

/**
 * One step of getting a new session ready, as `prepareSessionRepos` plans
 * it: making a repo's worktree, or running its setup command in it.
 */
export const SetupStep = Schema.Struct({
  /** Unique within the plan, such as `worktree:<repo id>`. */
  id: Schema.String,
  /** What it does, for the user, such as "Create a worktree of berth". */
  label: Schema.String,
  /** The shell text it runs, or null when it runs none of the user's. */
  command: Schema.NullOr(Schema.String),
});
export type SetupStep = typeof SetupStep.Type;

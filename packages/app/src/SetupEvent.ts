import * as Schema from "effect/Schema";
import { PreparedRepos } from "./PreparedRepos.ts";
import { SetupStep } from "./SetupStep.ts";

/**
 * What `prepareSessionRepos` reports as it goes. It sends the plan first,
 * then each step's progress in order, and ends with `ready` or, at the
 * first step that fails, `failed`.
 */
export const SetupEvent = Schema.Union([
  /** Every step it will take, before it takes any. */
  Schema.TaggedStruct("plan", { steps: Schema.Array(SetupStep) }),
  Schema.TaggedStruct("started", { step: Schema.String }),
  /** Some of a running command's output (stdout and stderr, interleaved). */
  Schema.TaggedStruct("output", { step: Schema.String, text: Schema.String }),
  Schema.TaggedStruct("done", { step: Schema.String }),
  /** A step failed, so nothing more runs and what was made is cleaned up. */
  Schema.TaggedStruct("failed", {
    step: Schema.String,
    message: Schema.String,
  }),
  /** Every step is done: the repos to start the session with. */
  Schema.TaggedStruct("ready", { prepared: PreparedRepos }),
]);
export type SetupEvent = typeof SetupEvent.Type;

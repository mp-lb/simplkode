import * as Data from "effect/Data";

/** A setup step that failed, which stops the rest. */
export class StepFailed extends Data.TaggedError("StepFailed")<{
  readonly step: string;
  readonly message: string;
}> {}

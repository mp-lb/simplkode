import type * as Cause from "effect/Cause"

/** How a sessions or app call ended, for callers that need more than a message. */
export type CallOutcome<A> =
  | { readonly _tag: "success"; readonly value: A }
  | { readonly _tag: "interrupted" }
  | {
      readonly _tag: "failure"
      /** The call's error, flattened from its cause. */
      readonly error: unknown
      readonly cause: Cause.Cause<unknown>
    }

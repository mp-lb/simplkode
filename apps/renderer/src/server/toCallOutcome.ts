import * as Cause from "effect/Cause"
import * as Exit from "effect/Exit"
import type { CallOutcome } from "./CallOutcome"

/** Turns an Effect exit into a plain outcome. */
export function toCallOutcome<A>(exit: Exit.Exit<A, unknown>): CallOutcome<A> {
  if (Exit.isSuccess(exit)) return { _tag: "success", value: exit.value }

  if (Cause.hasInterruptsOnly(exit.cause)) return { _tag: "interrupted" }

  return {
    _tag: "failure",
    error: Cause.squash(exit.cause),
    cause: exit.cause,
  }
}

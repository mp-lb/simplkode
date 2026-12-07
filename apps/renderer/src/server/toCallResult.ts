import {
  GitCallError,
  RepoError,
  WorktreeError,
  ZapperError,
} from "@mp-lb/simplcode-app"
import { SessionError } from "@mp-lb/simplcode-sessions"
import type { CallOutcome } from "./CallOutcome"
import type { CallResult } from "./CallResult"

/** Turns a call's outcome into its value or a message for the user. */
export function toCallResult<A>(outcome: CallOutcome<A>): CallResult<A> {
  if (outcome._tag === "success") return { ok: true, value: outcome.value }

  if (outcome._tag === "interrupted")
    return { ok: false, message: "Cancelled." }

  const { error } = outcome

  if (
    error instanceof SessionError ||
    error instanceof RepoError ||
    error instanceof WorktreeError ||
    error instanceof ZapperError ||
    error instanceof GitCallError
  )
    return { ok: false, message: error.message }

  console.error("Sessions call failed", outcome.cause)

  return { ok: false, message: "The local server didn't answer. Try again." }
}

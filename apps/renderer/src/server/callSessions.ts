import {
  GitCallError,
  QuickChatError,
  RepoError,
  WorktreeError,
  ZapperError,
} from "@mp-lb/simplcode-app"
import { SessionError } from "@mp-lb/simplcode-sessions"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"

export type CallResult<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly message: string }

/** Runs a sessions or app call, turning its failure into a message for the user. */
export async function callSessions<A>(
  call: Effect.Effect<A, unknown>
): Promise<CallResult<A>> {
  const exit = await Effect.runPromiseExit(call)

  if (Exit.isSuccess(exit)) return { ok: true, value: exit.value }

  const error = Cause.squash(exit.cause)

  if (
    error instanceof SessionError ||
    error instanceof RepoError ||
    error instanceof WorktreeError ||
    error instanceof ZapperError ||
    error instanceof GitCallError ||
    error instanceof QuickChatError
  )
    return { ok: false, message: error.message }

  console.error("Sessions call failed", exit.cause)

  return { ok: false, message: "The local server didn't answer. Try again." }
}

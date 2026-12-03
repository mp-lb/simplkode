import { OrganizerError } from "@mp-lb/simplcode-app"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import type { SessionsConnection } from "../../server/SessionsConnection"
import type { OrganizerOutcome } from "./OrganizerOutcome"
import type { OrganizerRequest } from "./OrganizerRequest"

/**
 * Asks the server's organizer; any failure is an outcome, never a throw.
 * Aborting `signal` cancels the call, on the server too.
 */
export async function organizeDraftCall(
  connection: SessionsConnection,
  request: OrganizerRequest,
  signal: AbortSignal
): Promise<OrganizerOutcome> {
  const exit = await Effect.runPromiseExit(
    connection.app.organizeDraft(request),
    { signal }
  )

  if (Exit.isSuccess(exit)) return { ok: true, value: exit.value }

  if (Cause.hasInterruptsOnly(exit.cause))
    return { ok: false, reason: "unavailable", message: "Cancelled." }

  const error = Cause.squash(exit.cause)

  if (error instanceof OrganizerError)
    return { ok: false, reason: error.reason, message: error.message }

  console.error("The organizer call failed", exit.cause)

  return {
    ok: false,
    reason: "unavailable",
    message: "The local server didn't answer.",
  }
}

import { OrganizerError } from "@mp-lb/simplkode-app"
import { runCall } from "../../server/runCall"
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
  const outcome = await runCall(connection.app.organizeDraft(request), {
    signal,
  })

  if (outcome._tag === "success") return { ok: true, value: outcome.value }

  if (outcome._tag === "interrupted")
    return { ok: false, reason: "unavailable", message: "Cancelled." }

  if (outcome.error instanceof OrganizerError)
    return {
      ok: false,
      reason: outcome.error.reason,
      message: outcome.error.message,
    }

  console.error("The organizer call failed", outcome.cause)

  return {
    ok: false,
    reason: "unavailable",
    message: "The local server didn't answer.",
  }
}

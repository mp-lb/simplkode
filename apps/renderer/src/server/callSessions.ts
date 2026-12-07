import type * as Effect from "effect/Effect"
import type { CallResult } from "./CallResult"
import { runCall } from "./runCall"
import { toCallResult } from "./toCallResult"

/** Runs a sessions or app call, turning its failure into a message for the user. */
export async function callSessions<A>(
  call: Effect.Effect<A, unknown>
): Promise<CallResult<A>> {
  return toCallResult(await runCall(call))
}

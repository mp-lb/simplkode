import * as Effect from "effect/Effect"
import type { CallOutcome } from "./CallOutcome"
import { toCallOutcome } from "./toCallOutcome"

/**
 * Runs a sessions or app call and says how it ended; it never throws.
 * Aborting `signal` cancels the call, on the server too.
 */
export async function runCall<A>(
  call: Effect.Effect<A, unknown>,
  options?: { readonly signal?: AbortSignal }
): Promise<CallOutcome<A>> {
  return toCallOutcome(await Effect.runPromiseExit(call, options))
}

import { callSessions } from "../server/callSessions"

/**
 * Runs a sessions call for a control, clearing the last error first and
 * reporting a failure through `onError`. Resolves to whether it worked.
 */
export function useSessionCall(onError: (message: string | null) => void) {
  return async (effect: Parameters<typeof callSessions>[0]) => {
    onError(null)

    const result = await callSessions(effect)

    if (!result.ok) onError(result.message)

    return result.ok
  }
}

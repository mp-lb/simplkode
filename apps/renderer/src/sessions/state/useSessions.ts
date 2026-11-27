import type { CreateSessionInput } from "@mp-lb/simplcode-session"
import { useCallback, useEffect, useReducer } from "react"
import { getSessionsBridge } from "../getSessionsBridge"
import { initialSessionsState } from "./SessionsState"
import { sessionsReducer } from "./sessionsReducer"

/** The session list and open sessions, kept in sync with the main process. */
export const useSessions = () => {
  const [state, dispatch] = useReducer(sessionsReducer, initialSessionsState)

  useEffect(() => {
    const bridge = getSessionsBridge()

    const unsubscribe = bridge.onChange((change) =>
      dispatch({ type: "changed", change })
    )

    void bridge
      .list()
      .then((summaries) => dispatch({ type: "listed", summaries }))

    return unsubscribe
  }, [])

  const open = useCallback(async (sessionId: string) => {
    const session = await getSessionsBridge().get(sessionId)
    if (session) dispatch({ type: "loaded", session })
  }, [])

  const create = useCallback(async (input: CreateSessionInput) => {
    const session = await getSessionsBridge().create(input)
    dispatch({ type: "loaded", session })
    return session
  }, [])

  return { ...state, open, create }
}

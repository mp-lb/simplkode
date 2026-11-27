import { toSessionSummary } from "@mp-lb/simplcode-session"
import type { SessionsAction } from "./SessionsAction"
import type { SessionsState } from "./SessionsState"
import { upsertById } from "./upsertById"

export const sessionsReducer = (
  state: SessionsState,
  action: SessionsAction
): SessionsState => {
  switch (action.type) {
    case "listed":
      return { ...state, summaries: action.summaries }

    case "loaded":
      return {
        summaries: upsertById(
          state.summaries,
          toSessionSummary(action.session),
          "start"
        ),
        details: { ...state.details, [action.session.id]: action.session },
      }

    case "changed": {
      const { change } = action

      if (change.type === "summary") {
        const detail = state.details[change.summary.id]
        return {
          summaries: upsertById(state.summaries, change.summary, "start"),
          details: detail
            ? {
                ...state.details,
                [detail.id]: { ...detail, ...change.summary },
              }
            : state.details,
        }
      }

      // Sessions that aren't open are fetched whole when they are opened.
      const detail = state.details[change.sessionId]
      if (!detail) return state
      return {
        ...state,
        details: {
          ...state.details,
          [detail.id]: {
            ...detail,
            items: upsertById(detail.items, change.item, "end"),
          },
        },
      }
    }
  }
}

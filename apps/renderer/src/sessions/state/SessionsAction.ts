import type {
  Session,
  SessionChange,
  SessionSummary,
} from "@mp-lb/simplcode-session"

export type SessionsAction =
  | { type: "listed"; summaries: SessionSummary[] }
  | { type: "loaded"; session: Session }
  | { type: "changed"; change: SessionChange }

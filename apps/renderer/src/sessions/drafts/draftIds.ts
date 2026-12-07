import type { SessionId } from "@mp-lb/simplkode-sessions"

/** Ids for drafts: a new chat's are random; a reply's is its chat's. */
export const draftIds = {
  newChat: () => `draft:${crypto.randomUUID()}`,
  reply: (sessionId: SessionId) => `reply:${sessionId}`,
}

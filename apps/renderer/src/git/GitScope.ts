import type { SessionId } from "@mp-lb/simplkode-sessions"

/** Which repos the git dialog lists: the open chat's, or every repo. */
export type GitScope =
  | { readonly _tag: "chat"; readonly sessionId: SessionId }
  | { readonly _tag: "all" }

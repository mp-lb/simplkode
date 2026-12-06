import type { SessionId } from "@mp-lb/simplcode-sessions"

/** A git action the palette started: on some of a chat's repos, or every repo. */
export type GitWorkflow = {
  readonly action: "status" | "sync" | "commit"
  readonly scope:
    | { readonly _tag: "chat"; readonly sessionId: SessionId }
    | { readonly _tag: "all" }
}

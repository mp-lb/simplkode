import type { RepoId } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"

/** Which repos the git dialog lists: the open chat's, one repo, or every repo. */
export type GitScope =
  | { readonly _tag: "chat"; readonly sessionId: SessionId }
  | { readonly _tag: "repo"; readonly repoId: RepoId }
  | { readonly _tag: "all" }

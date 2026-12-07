import type { Draft } from "@mp-lb/simplcode-app"
import type { Session } from "@mp-lb/simplcode-sessions"

/** A row surfaced in Needs attention above the filters: a session or an open draft. */
export type AttentionItem =
  | { readonly kind: "session"; readonly session: Session }
  | { readonly kind: "draft"; readonly draft: Draft }

import { SessionLabels } from "@mp-lb/simplkode-app"
import { Session } from "@mp-lb/simplkode-sessions"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"

/** What this device last saw of a computer's chats, for while it's away. */
export type CachedChats = {
  readonly sessions: ReadonlyArray<Session>
  readonly labels: ReadonlyArray<SessionLabels>
  /** When it was seen (ms since the epoch). */
  readonly at: number
}

const Cached = Schema.Record(
  Schema.String,
  Schema.Struct({
    sessions: Schema.Array(Session),
    labels: Schema.Array(SessionLabels),
    at: Schema.Number,
  })
)

const CachedJson = Schema.fromJsonString(Cached)
const key = "simplkode-fleet-chats"

/**
 * The chats of computers that aren't this one, as last seen, in local
 * storage. Only shown, never written back to a computer (it's the truth).
 */
export const fleetCache = {
  read: (): Record<string, CachedChats> => {
    const stored = globalThis.localStorage?.getItem(key)
    if (!stored) return {}
    return Option.getOrElse(
      Schema.decodeUnknownOption(CachedJson)(stored),
      () => ({})
    )
  },
  write: (chats: Record<string, CachedChats>) => {
    try {
      globalThis.localStorage?.setItem(
        key,
        Schema.encodeSync(CachedJson)(chats)
      )
    } catch {
      // Full or unavailable: the cache is only a convenience.
    }
  },
  /** Forgets every computer's chats, when signing out. */
  forget: () => globalThis.localStorage?.removeItem(key),
}

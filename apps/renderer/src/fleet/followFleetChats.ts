import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Schedule from "effect/Schedule"
import * as Stream from "effect/Stream"
import { type CachedChats, fleetCache } from "./fleetCache"
import type { FleetSource } from "./FleetSource"

type Chats = {
  sessions: ReadonlyArray<Session> | null
  labels: ReadonlyArray<SessionLabels> | null
  at: number
}

/** The chats across the fleet, merged; each chat stays its computer's. */
export type FleetChats = {
  /** Every computer's chats, or null until there's something to show. */
  readonly sessions: () => ReadonlyArray<Session> | null
  readonly labels: () => ReadonlyArray<SessionLabels> | null
  /** The computer a chat belongs to, if it's known. */
  readonly computerOf: (id: SessionId) => string | null
  readonly subscribe: (listener: () => void) => () => void
}

/**
 * Follows every online computer's chat list and labels, and keeps what it
 * last saw of the others (in `fleetCache`, so they show while away, rule 5
 * of the fleet). It only reads: nothing here is ever sent to a computer.
 */
export function followFleetChats(source: FleetSource): FleetChats {
  const chats = new Map<string, Chats>(
    Object.entries(fleetCache.read()).map(([id, cached]) => [id, cached])
  )

  const following = new Map<string, Fiber.Fiber<unknown, unknown>>()
  const listeners = new Set<() => void>()
  let owners = new Map<SessionId, string>()
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  const changed = () => {
    owners = new Map()
    for (const [computer, { sessions }] of chats)
      for (const session of sessions ?? []) owners.set(session.id, computer)
    for (const listener of listeners) listener()
  }

  // Keeps other computers' chats for next time, at most once a second.
  const save = () => {
    saveTimer ??= setTimeout(() => {
      saveTimer = null

      const local = new Set(
        source
          .computers()
          .filter((one) => one.local)
          .map((one) => one.id)
      )

      const kept: Record<string, CachedChats> = {}
      for (const [id, { sessions, labels, at }] of chats)
        if (!local.has(id) && sessions && labels)
          kept[id] = { sessions, labels, at }
      fleetCache.write(kept)
    }, 1000)
  }

  const set = (id: string, next: Partial<Chats>) => {
    const current = chats.get(id) ?? { sessions: null, labels: null, at: 0 }
    chats.set(id, { ...current, ...next, at: Date.now() })
    changed()
    save()
  }

  const follow = (id: string) => {
    const connection = source.connect(id)

    const retrying = <A>(
      stream: Stream.Stream<A, unknown>,
      on: (a: A) => void
    ) =>
      stream.pipe(
        Stream.runForEach((item) => Effect.sync(() => on(item))),
        Effect.retry(Schedule.spaced("1 second"))
      )

    following.set(
      id,
      Effect.runFork(
        Effect.all(
          [
            retrying(connection.client.list(), (sessions) =>
              set(id, { sessions })
            ),
            retrying(connection.app.labels(), (labels) => set(id, { labels })),
          ],
          { concurrency: "unbounded", discard: true }
        )
      )
    )
  }

  // Follows exactly the online computers.
  const sync = () => {
    const members = source.computers()

    const online = new Set(
      members
        .filter((one) => one.state.status === "online")
        .map((one) => one.id)
    )

    for (const [id, fiber] of following)
      if (!online.has(id)) {
        following.delete(id)
        void Effect.runFork(Fiber.interrupt(fiber))
      }

    for (const id of online) if (!following.has(id)) follow(id)
    changed()
  }

  source.subscribe(sync)
  sync()

  const known = () => {
    const members = new Set(source.computers().map((one) => one.id))
    return [...chats].filter(([id]) => members.has(id))
  }

  return {
    sessions: () => {
      const shown = known()
      const local = source.computers().find((one) => one.local)

      // The window waits for its own computer; the phone for the account.
      const ready = local
        ? chats.get(local.id)?.sessions != null
        : source.settled() || shown.some(([, one]) => one.sessions)

      return ready ? shown.flatMap(([, one]) => one.sessions ?? []) : null
    },
    labels: () => {
      const shown = known()
      return shown.some(([, one]) => one.labels)
        ? shown.flatMap(([, one]) => one.labels ?? [])
        : null
    },
    computerOf: (id) => owners.get(id) ?? null,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

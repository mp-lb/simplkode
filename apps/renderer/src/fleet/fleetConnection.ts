import type { AppClient } from "@mp-lb/simplkode-app"
import type { SessionsClient } from "@mp-lb/simplkode-sessions"
import * as Effect from "effect/Effect"
import * as Queue from "effect/Queue"
import * as Stream from "effect/Stream"
import { remoteWebSocketConstructor } from "@mp-lb/simplkode-remote-protocol"
import { openSessionsConnection } from "../server/openSessionsConnection"
import type { SessionsConnection } from "../server/SessionsConnection"
import { type FleetChats, followFleetChats } from "./followFleetChats"
import type { FleetSource } from "./FleetSource"
import type { FleetView } from "./FleetView"

// The chat a call is about, if its payload names one.
const chatOf = (payload: unknown): string | null => {
  if (typeof payload !== "object" || payload === null) return null
  const { id, sessionId } = payload as { id?: unknown; sessionId?: unknown }
  return typeof id === "string"
    ? id
    : typeof sessionId === "string"
      ? sessionId
      : null
}

// A snapshot stream of what `read` gives, whenever the chats change.
const snapshots = <A>(chats: FleetChats, read: () => A | null) =>
  Stream.callback<A>((queue) =>
    Effect.gen(function* () {
      const emit = () => {
        const value = read()
        if (value !== null) Queue.offerUnsafe(queue, value)
      }

      emit()
      const stop = chats.subscribe(emit)
      yield* Effect.addFinalizer(() => Effect.sync(stop))
    })
  )

// A client whose calls go to the computer `route` picks for their payload,
// except `merged` ones, answered across the fleet.
const routed = <C extends object>(
  pick: (connection: SessionsConnection) => C,
  route: (name: string, payload: unknown) => SessionsConnection,
  merged: Record<string, () => unknown>
) =>
  new Proxy({} as C, {
    get: (_, name: string) =>
      merged[name] ??
      ((payload: unknown, options: unknown) =>
        (
          pick(route(name, payload)) as Record<
            string,
            (payload: unknown, options: unknown) => unknown
          >
        )[name]!(payload, options)),
  })

/**
 * The window's (or phone's) one connection, across the fleet: a call that
 * names a chat goes to the chat's computer, a new chat to the computer
 * picked for new chats, and the rest to `home` (this computer, or the
 * phone's). The chat list and labels are every computer's, merged. Each
 * computer stays the truth: nothing is written anywhere else.
 */
export function fleetConnection(input: {
  readonly source: FleetSource
  /** Where calls that aren't about a chat go. */
  readonly home: () => string | null
  /** Attachment and upload URLs, for this computer's chats. */
  readonly httpBaseUrl: string | null
}): SessionsConnection & { readonly fleet: FleetView } {
  const { source } = input
  const chats = followFleetChats(source)
  let newChatsOn: string | null = null
  const listeners = new Set<() => void>()
  const changed = () => listeners.forEach((listener) => listener())
  source.subscribe(() => {
    if (newChatsOn && source.visibility?.isHidden(newChatsOn)) newChatsOn = null
    changed()
  })

  chats.subscribe(changed)

  const fleet: FleetView = {
    ...(source.visibility && { visibility: source.visibility }),
    members: source.computers,
    computerOf: chats.computerOf,
    newChatsOn: () => {
      const members = source.computers()
      const picked = members.find((one) => one.id === newChatsOn)
      return picked ? picked.id : input.home()
    },
    setNewChatsOn: (id) => {
      newChatsOn = id
      changed()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }

  // With no computer at all, calls wait (and fail in time) instead of throwing.
  let unreachable: SessionsConnection | null = null

  const nowhere = () =>
    (unreachable ??= openSessionsConnection({
      socketUrl: (path) => Effect.succeed(`remote:${path}`),
      webSocket: remoteWebSocketConstructor(
        { open: () => null },
        async () => false
      ),
      httpBaseUrl: null,
    }))

  const route = (name: string, payload: unknown) => {
    const target =
      name === "start" || name === "import"
        ? fleet.newChatsOn()
        : (() => {
            const chat = chatOf(payload)
            return (chat && chats.computerOf(chat as never)) || input.home()
          })()

    return target === null ? nowhere() : source.connect(target)
  }

  return {
    client: routed<SessionsClient>((one) => one.client, route, {
      list: () => snapshots(chats, chats.sessions),
    }),
    app: routed<AppClient>((one) => one.app, route, {
      labels: () => snapshots(chats, chats.labels),
    }),
    httpBaseUrl: input.httpBaseUrl,
    fleet,
  }
}

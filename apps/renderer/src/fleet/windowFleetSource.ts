import type { FleetState } from "@mp-lb/simplkode-app"
import { sessionsSocketUrl } from "@mp-lb/simplkode-sessions"
import * as Effect from "effect/Effect"
import * as Schedule from "effect/Schedule"
import * as Stream from "effect/Stream"
import type { DesktopBridge } from "../DesktopBridge"
import { openSessionsConnection } from "../server/openSessionsConnection"
import type { SessionsConnection } from "../server/SessionsConnection"
import type { FleetMember, FleetSource } from "./FleetSource"

// This computer, before the server has said what it's called in the fleet.
const LOCAL = "local"

/**
 * The window's computers: its own (over its local sockets), and the others
 * its server reaches, as the server's fleet state lists them. Their
 * connections go through the server (`/fleet/<id>/…`), which holds the keys.
 */
export function windowFleetSource(
  server: DesktopBridge["server"],
  local: SessionsConnection
): FleetSource & { readonly home: () => string } {
  let state: FleetState | null = null
  const connections = new Map<string, SessionsConnection>()
  const listeners = new Set<() => void>()

  const changed = () => listeners.forEach((listener) => listener())
  let key = ""
  let hidden = new Set<string>()

  const visibility = {
    isHidden: (id: string) => hidden.has(id),
    setHidden: (id: string, hide: boolean) => {
      if (!state?.computers.some((one) => one.id === id)) return
      if (hide) hidden.add(id)
      else hidden.delete(id)

      try {
        localStorage.setItem(key, JSON.stringify([...hidden]))
      } catch {
        // Keep the choice for this window if storage is unavailable.
      }

      changed()
    },
  }

  void Effect.runFork(
    local.app.fleet().pipe(
      Stream.runForEach((next) =>
        Effect.sync(() => {
          state = next
          const nextKey = `simplkode-hidden-computers:${next.self.id}:${next.account.user?.id}`

          if (nextKey !== key) {
            key = nextKey
            hidden = readHidden(key)
          }

          changed()
        })
      ),
      Effect.retry(Schedule.spaced("1 second"))
    )
  )

  const computers = (): ReadonlyArray<FleetMember> => {
    if (!state) return []

    const self: FleetMember = {
      id: state.self.id,
      name: state.self.name,
      local: true,
      state: { status: "online" },
      lastSeen: Date.now(),
      version: null,
    }

    return [
      self,
      ...state.computers
        .filter((computer) => !hidden.has(computer.id))
        .map((computer) => ({ ...computer, local: false })),
    ]
  }

  const connect = (id: string) => {
    if (id === LOCAL || state?.self.id === id) return local
    let connection = connections.get(id)

    if (!connection) {
      // Opening is lazy: the clients dial on their first call.
      connection = openRemote(server, id)
      connections.set(id, connection)
    }

    return connection
  }

  return {
    visibility,
    computers,
    settled: () => state !== null,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    connect,
    home: () => state?.self.id ?? LOCAL,
  }
}

function readHidden(key: string): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? "[]")
    if (Array.isArray(ids))
      return new Set(ids.filter((id) => typeof id === "string"))
  } catch {
    // Invalid or unavailable preferences leave every computer visible.
  }

  return new Set()
}

// Another computer's clients, through this window's server.
const openRemote = (
  server: DesktopBridge["server"],
  id: string
): SessionsConnection =>
  openSessionsConnection({
    socketUrl: (path) =>
      sessionsSocketUrl({
        httpBaseUrl: server.httpBaseUrl,
        bearerToken: Effect.promise(() => server.bearerToken()),
        path: `/fleet/${encodeURIComponent(id)}${path}`,
      }),
    httpBaseUrl: null,
  })

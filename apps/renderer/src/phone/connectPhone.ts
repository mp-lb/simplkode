import {
  computerWebSocket,
  driveComputers,
  type FleetSend,
  joinFleet,
  type RemoteStream,
} from "@mp-lb/simplkode-remote-protocol"
import {
  descriptorCheck,
  SERVER_DESCRIPTOR_PATH,
} from "@mp-lb/simplkode-sessions"
import * as Effect from "effect/Effect"
import { fleetConnection } from "../fleet/fleetConnection"
import type { FleetMember, FleetSource } from "../fleet/FleetSource"
import { rememberComputers } from "../fleet/rememberComputers"
import { openSessionsConnection } from "../server/openSessionsConnection"
import type { SessionsConnection } from "../server/SessionsConnection"
import { callTracker } from "./callTracker"
import { deviceName } from "./deviceName"
import { phoneAccessToken } from "./phoneAccessToken"
import { phoneDevice } from "./phoneDevice"
import { phoneRelayUrl } from "./phoneRelayUrl"
import type { PhoneRemote, RemoteLogEntry } from "./PhoneRemote"
import type { PhoneStatus } from "./PhoneStatus"
import { phoneStatusOf } from "./phoneStatusOf"

const keptEntries = 200

/**
 * Joins the phone to the fleet: signed in to MAP Lab, with its own keys
 * (signing in is joining; there's nothing to pair), and through the relay
 * to every computer on the account, each end-to-end encrypted and checked
 * for its version. Keeps a log and times the clients' calls, for
 * Connection details.
 */
export function connectPhone(): PhoneRemote {
  const relayUrl = phoneRelayUrl()
  const { id, keys } = phoneDevice.get()
  const listeners = new Set<() => void>()
  let log: ReadonlyArray<RemoteLogEntry> = []
  let status: PhoneStatus = "connecting"
  const states = new Map<string, string>()

  const changed = () => listeners.forEach((listener) => listener())
  const calls = callTracker(changed)

  const record = (text: string) => {
    log = [...log.slice(1 - keptEntries), { at: Date.now(), text }]
    changed()
  }

  const joined = joinFleet({
    relayUrl,
    token: phoneAccessToken,
    device: { id, name: deviceName(navigator.userAgent) },
    keys,
    drive: (send: FleetSend) =>
      driveComputers({
        self: id,
        keys,
        send,
        descriptorPath: SERVER_DESCRIPTOR_PATH,
        checkVersion: descriptorCheck,
        onChange: () => update(),
      }),
    onStatus: (next) => {
      record(`Relay: ${next}`)
      update()
    },
  })

  const drive = joined.drive!

  const source: FleetSource = rememberComputers({
    computers: () =>
      drive.computers().map((one): FleetMember => ({ ...one, local: false })),
    settled: () => joined.devices().length > 0,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    connect: (computer) => connect(computer),
  })

  // Works out the status, and logs each computer's changes.
  const update = () => {
    for (const computer of drive.computers()) {
      const now = computer.state.status

      if (states.get(computer.id) !== now) {
        states.set(computer.id, now)
        record(`${computer.name}: ${now}`)
      }
    }

    const next = phoneStatusOf(
      joined.status(),
      source.computers(),
      source.settled()
    )

    if (next !== status) record(`Status: ${next}`)
    status = next
    changed()
  }

  // A computer's streams, timed for Connection details.
  let streams = 0

  const open = (
    computer: string,
    path: string,
    handlers: Parameters<typeof drive.open>[2]
  ): RemoteStream | null => {
    const stream = ++streams

    const opened = drive.open(computer, path, {
      onMessage: (data) => {
        calls.received(stream, data)
        handlers.onMessage(data)
      },
      onClose: (reason) => {
        calls.ended(stream)
        record(`Closed ${path}${reason ? `: ${reason}` : ""}`)
        handlers.onClose(reason)
      },
    })

    if (!opened) return null
    record(`Opened ${path}`)
    return {
      send: (data) => {
        calls.sent(stream, path, data)
        opened.send(data)
      },
      close: () => {
        calls.ended(stream)
        opened.close()
      },
    }
  }

  const connections = new Map<string, SessionsConnection>()

  const connect = (computer: string) => {
    let connection = connections.get(computer)

    if (!connection) {
      connection = openSessionsConnection({
        socketUrl: (path) => Effect.succeed(`remote:${path}`),
        webSocket: computerWebSocket(
          { computers: drive.computers, open },
          computer
        ),
        httpBaseUrl: null,
      })

      connections.set(computer, connection)
    }

    return connection
  }

  // Calls that aren't about a chat go to an online computer, else any.
  const home = () => {
    const computers = source.computers()
    return (
      computers.find((one) => one.state.status === "online")?.id ??
      computers[0]?.id ??
      null
    )
  }

  record(`Connecting to ${relayUrl}`)

  return {
    relayUrl,
    status: () => status,
    computers: source.computers,
    log: () => log,
    calls: calls.calls,
    onChange: source.subscribe,
    connection: fleetConnection({ source, home, httpBaseUrl: null }),
    close: joined.close,
  }
}

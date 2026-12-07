import {
  connectEndpoint,
  type Envelope,
  openStreams,
} from "@mp-lb/simplcode-remote-protocol"
import type { SessionsConnection } from "../server/SessionsConnection"
import { connectRemoteSessions } from "./connectRemoteSessions"
import { phoneAccessToken } from "./phoneAccessToken"
import { phoneRelayUrl } from "./phoneRelayUrl"
import type { PhoneRemote, RemoteLogEntry } from "./PhoneRemote"

const keptEntries = 200

// How long a client's socket waits for the computer before failing, so the
// client retries (Effect's sockets give up on opening after ten seconds).
const waitForComputerMs = 8_000

/**
 * Connects the phone to the relay, signed in to MAP Lab, which joins it
 * with the computer on the same account. Streams to the bridge end
 * whenever the computer goes away; the clients open them again once it's
 * back. Keeps a log of what happened, for Connection details.
 */
export function connectPhone(): PhoneRemote {
  const listeners = new Set<() => void>()
  const relayUrl = phoneRelayUrl()
  const paths = new Map<number, string>()
  let log: ReadonlyArray<RemoteLogEntry> = []
  let connection: Promise<SessionsConnection> | null = null

  const changed = () => listeners.forEach((listener) => listener())

  const record = (text: string) => {
    log = [...log.slice(1 - keptEntries), { at: Date.now(), text }]
    changed()
  }

  // Logs the streams opening and closing, both ways.
  const noteStream = (envelope: Envelope, from: "phone" | "computer") => {
    if (envelope.t === "open") {
      paths.set(envelope.stream, envelope.path)
      record(`Opened ${envelope.path}`)
    } else if (envelope.t === "close" && paths.has(envelope.stream)) {
      const path = paths.get(envelope.stream)
      paths.delete(envelope.stream)
      const reason = envelope.reason ? `: ${envelope.reason}` : ""
      record(`Closed ${path} (by the ${from}${reason})`)
    }
  }

  const streams = openStreams((envelope) => {
    noteStream(envelope, "phone")
    endpoint.send(envelope)
  })

  const endpoint = connectEndpoint({
    relayUrl,
    role: "phone",
    token: phoneAccessToken,
    onEnvelope: (envelope) => {
      noteStream(envelope, "computer")
      streams.receive(envelope)
    },
    onStatus: (status) => {
      record(`Status: ${status}`)

      if (status !== "connected") {
        paths.clear()
        streams.dropAll("Lost the connection")
      }
    },
  })

  record(`Connecting to ${relayUrl}`)

  return {
    relayUrl,
    status: endpoint.status,
    log: () => log,
    onChange: (listener) => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    connect: () =>
      (connection ??= connectRemoteSessions(streams, async () => {
        const connected = await endpoint.whenConnected(waitForComputerMs)
        if (!connected) record("Gave up waiting for the computer; retrying")

        return connected
      })),
    close: endpoint.close,
  }
}

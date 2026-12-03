import {
  connectEndpoint,
  openStreams,
  type RemotePairing,
} from "@mp-lb/simplcode-remote-protocol"
import type { SessionsConnection } from "../server/SessionsConnection"
import { connectRemoteSessions } from "./connectRemoteSessions"
import type { PhoneRemote } from "./PhoneRemote"

/**
 * Connects the phone to its relay with `pairing`. Streams to the bridge end
 * whenever the computer goes away; the clients open them again once it's back.
 */
export function connectPhone(pairing: RemotePairing): PhoneRemote {
  const listeners = new Set<() => void>()
  const streams = openStreams((envelope) => endpoint.send(envelope))
  let connection: Promise<SessionsConnection> | null = null

  const endpoint = connectEndpoint({
    pairing,
    role: "phone",
    onEnvelope: (envelope) => streams.receive(envelope),
    onStatus: (status) => {
      if (status !== "connected") streams.dropAll("Lost the connection")
      listeners.forEach((listener) => listener())
    },
  })

  return {
    status: endpoint.status,
    onStatus: (listener) => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    connect: () =>
      (connection ??= connectRemoteSessions(
        streams,
        () => endpoint.status() === "connected"
      )),
    close: endpoint.close,
  }
}

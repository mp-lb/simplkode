import {
  connectEndpoint,
  type Envelope,
  openStreams,
} from "@mp-lb/simplcode-remote-protocol"
import {
  apiCompatibility,
  SERVER_DESCRIPTOR_PATH,
  ServerDescriptor,
} from "@mp-lb/simplcode-sessions"
import * as Schema from "effect/Schema"
import type { SessionsConnection } from "../server/SessionsConnection"
import { callTracker } from "./callTracker"
import { connectRemoteSessions } from "./connectRemoteSessions"
import { phoneAccessToken } from "./phoneAccessToken"
import { phoneRelayUrl } from "./phoneRelayUrl"
import type { PhoneRemote, RemoteLogEntry } from "./PhoneRemote"
import type { PhoneStatus } from "./PhoneStatus"

const keptEntries = 200

// How long a client's socket waits for the computer before failing, so the
// client retries (Effect's sockets give up on opening after ten seconds).
const waitForComputerMs = 8_000

// Computers from before the descriptor speak the first version.
const versionBeforeDescriptor = 1

const readDescriptor = Schema.decodeUnknownOption(
  Schema.fromJsonString(ServerDescriptor)
)

/**
 * Connects the phone to the relay, signed in to MAP Lab, which joins it
 * with the computer on the same account. Each time the computer is there,
 * it first checks the computer's version, and only lets the clients in if
 * they can talk. Streams to the bridge end whenever the computer goes away;
 * the clients open them again once it's back. Keeps a log of what
 * happened, for Connection details.
 */
export function connectPhone(): PhoneRemote {
  const listeners = new Set<() => void>()
  const relayUrl = phoneRelayUrl()
  const paths = new Map<number, string>()
  let status: PhoneStatus = "connecting"
  let log: ReadonlyArray<RemoteLogEntry> = []
  let connection: Promise<SessionsConnection> | null = null

  const changed = () => listeners.forEach((listener) => listener())
  const calls = callTracker(changed)

  const record = (text: string) => {
    log = [...log.slice(1 - keptEntries), { at: Date.now(), text }]
    changed()
  }

  const setStatus = (next: PhoneStatus) => {
    if (status === next) return
    status = next
    record(`Status: ${next}`)
  }

  // Logs the streams opening and closing, both ways, and times the calls
  // on them.
  const noteStream = (envelope: Envelope, from: "phone" | "computer") => {
    if (envelope.t === "open") {
      paths.set(envelope.stream, envelope.path)
      record(`Opened ${envelope.path}`)
    } else if (envelope.t === "data") {
      if (from === "phone")
        calls.sent(
          envelope.stream,
          paths.get(envelope.stream) ?? "?",
          envelope.data
        )
      else calls.received(envelope.stream, envelope.data)
    } else if (paths.has(envelope.stream)) {
      const path = paths.get(envelope.stream)
      paths.delete(envelope.stream)
      calls.ended(envelope.stream)
      const reason = envelope.reason ? `: ${envelope.reason}` : ""
      record(`Closed ${path} (by the ${from}${reason})`)
    }
  }

  const streams = openStreams((envelope) => {
    noteStream(envelope, "phone")
    endpoint.send(envelope)
  })

  // Reads the computer's descriptor: one message, then the stream closes.
  // A computer from before descriptors just closes it.
  const checkComputer = () => {
    let answered = false
    const asked = Date.now()

    streams.open(SERVER_DESCRIPTOR_PATH, {
      onMessage: (data) => {
        const descriptor = readDescriptor(data)
        if (descriptor._tag === "None") return
        answered = true
        const { apiVersion, appVersion } = descriptor.value
        record(`Computer runs Simplcode ${appVersion} (API ${apiVersion})`)
        record(`Round trip to the computer: ${Date.now() - asked} ms`)
        decide(apiVersion)
      },
      onClose: () => {
        if (answered || endpoint.status() !== "connected") return
        record("Computer runs Simplcode from before version checks")
        decide(versionBeforeDescriptor)
      },
    })
  }

  const decide = (apiVersion: number) => {
    const compatibility = apiCompatibility(apiVersion)

    setStatus(
      compatibility === "compatible"
        ? "connected"
        : compatibility === "updateServer"
          ? "updateComputer"
          : "updatePhone"
    )
  }

  const endpoint = connectEndpoint({
    relayUrl,
    role: "phone",
    token: phoneAccessToken,
    onEnvelope: (envelope) => {
      noteStream(envelope, "computer")
      streams.receive(envelope)
    },
    onStatus: (next) => {
      if (next !== "connected") {
        paths.clear()
        streams.dropAll("Lost the connection")
        setStatus(next)
        return
      }

      setStatus("checking")
      checkComputer()
    },
  })

  // True once the clients may talk to the computer; false after `timeoutMs`.
  const whenUsable = (timeoutMs: number) =>
    new Promise<boolean>((resolve) => {
      const settle = (usable: boolean) => {
        clearTimeout(timer)
        listeners.delete(check)
        resolve(usable)
      }

      const check = () => {
        if (status === "connected") settle(true)
      }

      const timer = setTimeout(() => settle(false), timeoutMs)
      listeners.add(check)
      check()
    })

  record(`Connecting to ${relayUrl}`)

  return {
    relayUrl,
    status: () => status,
    log: () => log,
    calls: calls.calls,
    onChange: (listener) => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    connect: () =>
      (connection ??= connectRemoteSessions(streams, () =>
        whenUsable(waitForComputerMs)
      )),
    close: endpoint.close,
  }
}

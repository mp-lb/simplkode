import {
  connectSecurePhone,
  type RefuseReason,
} from "@mp-lb/simplkode-remote-protocol"
import {
  apiCompatibility,
  SERVER_DESCRIPTOR_PATH,
  ServerDescriptor,
} from "@mp-lb/simplkode-sessions"
import * as Schema from "effect/Schema"
import type { SessionsConnection } from "../server/SessionsConnection"
import { callTracker } from "./callTracker"
import { connectRemoteSessions } from "./connectRemoteSessions"
import { deviceName } from "./deviceName"
import { phoneAccessToken } from "./phoneAccessToken"
import { phoneRelayUrl } from "./phoneRelayUrl"
import type { PhoneRemote, RemoteLogEntry } from "./PhoneRemote"
import type { PhoneStatus } from "./PhoneStatus"
import { storedPairing } from "./storedPairing"

const keptEntries = 200

// How long a client's socket waits for the computer before failing, so the
// client retries (Effect's sockets give up on opening after ten seconds).
const waitForComputerMs = 8_000

// A computer that doesn't answer `start` in this long predates encryption.
const securingTimeoutMs = 10_000

// Computers from before the descriptor speak the first version.
const versionBeforeDescriptor = 1

const readDescriptor = Schema.decodeUnknownOption(
  Schema.fromJsonString(ServerDescriptor)
)

/**
 * Connects the phone to its computer: through the relay, signed in to
 * MAP Lab, and end-to-end encrypted (paired with the PIN, the first time).
 * Each time the connection is secure, it checks the computer's version,
 * and only lets the clients in if they can talk. Keeps a log of what
 * happened, and times the clients' calls, for Connection details.
 */
export function connectPhone(): PhoneRemote {
  const listeners = new Set<() => void>()
  const relayUrl = phoneRelayUrl()
  const paths = new Map<number, string>()
  let status: PhoneStatus = "connecting"
  // The computer's verdict on its version, while the connection is secure.
  let version: "checking" | "connected" | "updateComputer" | "updatePhone" =
    "checking"
  let securingTimer: ReturnType<typeof setTimeout> | null = null
  let securingTimedOut = false
  let log: ReadonlyArray<RemoteLogEntry> = []
  let connection: Promise<SessionsConnection> | null = null

  const changed = () => listeners.forEach((listener) => listener())
  const calls = callTracker(changed)

  const record = (text: string) => {
    log = [...log.slice(1 - keptEntries), { at: Date.now(), text }]
    changed()
  }

  const phone = connectSecurePhone({
    relayUrl,
    token: phoneAccessToken,
    pairing: storedPairing,
    deviceName: deviceName(navigator.userAgent),
    onChange: () => update(),
    // Logs the streams opening and closing, both ways, and times the calls
    // on them. These are the envelopes inside the encryption.
    onEnvelope: (envelope, from) => {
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
    },
  })

  const next = (): PhoneStatus => {
    const relay = phone.status()
    if (relay !== "connected") return relay
    const security = phone.security()

    switch (security.step) {
      case "needsPin":
        return "needsPin"
      case "pairing":
        return "pairing"
      case "secure":
        return version
      default:
        return securingTimedOut ? "updateComputer" : "securing"
    }
  }

  // Works out the status after any change, and acts on entering a new one.
  const update = () => {
    const previous = status
    status = next()

    if (status === "securing" && !securingTimer)
      securingTimer = setTimeout(() => {
        securingTimedOut = true
        record(
          "The computer didn't answer: simplkode there predates encryption"
        )

        update()
      }, securingTimeoutMs)
    else if (status !== "securing" && status !== "updateComputer")
      clearSecuringTimer()

    if (status !== previous) {
      record(`Status: ${status}`)
      if (previous !== "checking" && status === "checking") checkComputer()
    }

    if (phone.security().step !== "secure") {
      paths.clear()
      version = "checking"
    }

    changed()
  }

  const clearSecuringTimer = () => {
    if (securingTimer) clearTimeout(securingTimer)
    securingTimer = null
    securingTimedOut = false
  }

  // Reads the computer's descriptor: one message, then the stream closes.
  // A computer from before descriptors just closes it.
  const checkComputer = () => {
    let answered = false
    const asked = Date.now()

    phone.streams.open(SERVER_DESCRIPTOR_PATH, {
      onMessage: (data) => {
        const descriptor = readDescriptor(data)
        if (descriptor._tag === "None") return
        answered = true
        const { apiVersion, appVersion } = descriptor.value
        record(`Computer runs simplkode ${appVersion} (API ${apiVersion})`)
        record(`Round trip to the computer: ${Date.now() - asked} ms`)
        decide(apiVersion)
      },
      onClose: () => {
        if (answered || phone.security().step !== "secure") return
        record("Computer runs simplkode from before version checks")
        decide(versionBeforeDescriptor)
      },
    })
  }

  const decide = (apiVersion: number) => {
    const compatibility = apiCompatibility(apiVersion)

    version =
      compatibility === "compatible"
        ? "connected"
        : compatibility === "updateServer"
          ? "updateComputer"
          : "updatePhone"

    update()
  }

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
    pinProblem: (): RefuseReason | null => {
      const security = phone.security()
      return security.step === "needsPin" ? security.problem : null
    },
    pair: phone.pair,
    log: () => log,
    calls: calls.calls,
    onChange: (listener) => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    connect: () =>
      (connection ??= connectRemoteSessions(phone.streams, () =>
        whenUsable(waitForComputerMs)
      )),
    close: phone.close,
  }
}

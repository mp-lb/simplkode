import type { Envelope } from "../Envelope.ts";
import { openStreams } from "../openStreams.ts";
import { parseEnvelope } from "../parseEnvelope.ts";
import type { SecureMessage } from "../secure/SecureMessage.ts";
import type { ComputerState, ComputerVersion } from "./ComputerState.ts";
import { drivingSecurity } from "./drivingSecurity.ts";
import type { VersionCheck } from "./VersionCheck.ts";

// A computer that doesn't finish the handshake in this long is tried again.
const startTimeoutMs = 10_000;
const maxRetryMs = 30_000;

const parse = (text: string): Envelope | null => {
  try {
    return parseEnvelope(JSON.parse(text));
  } catch {
    return null;
  }
};

/**
 * This device's connection to one computer, over the device's relay link:
 * the one place that retries reaching that computer, and the owner of its
 * state. While the relay lists the computer as connected, it encrypts a
 * connection to it, checks its version, and then lets streams through.
 */
export const computerLink = (input: {
  readonly device: string;
  readonly secret: Uint8Array;
  readonly send: (message: SecureMessage) => void;
  readonly descriptorPath: string;
  readonly checkVersion: VersionCheck;
  readonly onState: () => void;
}) => {
  let state: ComputerState = { status: "offline" };
  let present = false;
  let version: ComputerVersion | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let retryMs = 1_000;

  const setState = (next: ComputerState) => {
    state = next;
    if (next.status !== "online") streams.dropAll(`Computer ${next.status}`);
    input.onState();
  };

  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const streams = openStreams((envelope) =>
    security.send(JSON.stringify(envelope)),
  );

  const security = drivingSecurity({
    device: input.device,
    secret: input.secret,
    send: input.send,
    onState: (step) => {
      if (step === "secure") {
        clearTimer();
        retryMs = 1_000;
        checkVersion();
      } else if (step === "refused") {
        clearTimer();
        setState({ status: "notAllowed" });
      } else if (step === "idle" && present && state.status === "online")
        // The channel broke (a message that didn't decrypt): start again.
        begin();
    },
  });

  const begin = () => {
    clearTimer();
    if (!present) return;
    setState({ status: "connecting" });
    security.begin();
    timer = setTimeout(() => {
      timer = setTimeout(begin, retryMs);
      retryMs = Math.min(retryMs * 2, maxRetryMs);
    }, startTimeoutMs);
  };

  // Asks the computer's descriptor: one message, then the stream closes.
  const checkVersion = () => {
    let answer: string | null = null;
    streams.open(input.descriptorPath, {
      onMessage: (data) => (answer ??= data),
      onClose: () => {
        if (state.status !== "connecting" || !present) return;
        const verdict = input.checkVersion(answer);
        if (verdict.status === "ok") {
          version = verdict.version;
          setState({ status: "online" });
        } else setState(verdict);
      },
    });
  };

  return {
    state: () => state,
    /** What the computer ran when last online; null until then. */
    version: () => version,
    /** Whether the relay lists the computer as connected. */
    setPresent: (next: boolean) => {
      if (next === present) return;
      present = next;
      if (next) return begin();
      clearTimer();
      security.end();
      setState({ status: "offline" });
    },
    /** A message from the computer. */
    receive: (message: SecureMessage) => {
      const text = security.receive(message);
      const envelope = text === null ? null : parse(text);
      if (envelope) streams.receive(envelope);
    },
    /** Opens a stream to a path on the computer's server; works while online. */
    open: streams.open,
    /** Tries again now (the device came back, or the person asked). */
    retry: () => {
      if (present && state.status !== "online") begin();
    },
    close: () => {
      clearTimer();
      security.end();
      streams.dropAll("Closed");
    },
  };
};

export type ComputerLink = ReturnType<typeof computerLink>;

// simplkode dev tool (not from T3 Code).
import { simplkodeAdapter, startBridge } from "@mp-lb/simplkode-remote-bridge";
import type { PairingStore } from "@mp-lb/simplkode-remote-protocol";
import { startDevServer } from "../dev/startDevServer.ts";
import type { FaultyLink } from "./faultyLink.ts";

/** The PIN every computer in the harness shows. */
export const FLEET_PIN = "246810";

const memoryPairing = (): PairingStore => {
  let tries = 0;
  const secrets = new Map<string, Uint8Array>();
  return {
    pin: () => FLEET_PIN,
    tries: () => tries,
    setTries: (next) => (tries = next),
    secretOf: (device) => secrets.get(device) ?? null,
    addPhone: ({ device, secret }) => secrets.set(device, secret),
  };
};

/**
 * A computer: a throwaway server (its own home and port) and its bridge,
 * signed in to `account` and reaching the relay through `link`. The server
 * restarts in place (same home and port), as after an update or a crash.
 */
export const startComputer = async (input: {
  readonly port: number;
  readonly account: string;
}) => {
  let server = await startDevServer(input.port);
  const pairing = memoryPairing();
  let bridge: ReturnType<typeof startBridge> | null = null;

  const adapter = simplkodeAdapter({
    httpBaseUrl: server.httpBaseUrl,
    bearerToken: async () => server.bearerToken,
    appVersion: "fleet",
  });

  return {
    server: () => server,
    /** Starts its bridge on `link`, replacing any running one. */
    connect: (link: FaultyLink) => {
      bridge?.stop();
      bridge = startBridge({
        relayUrl: link.url,
        token: async () => `token-${input.account}`,
        adapter,
        pairing,
      });
    },
    bridgeStatus: () => bridge?.status() ?? "closed",
    disconnect: () => {
      bridge?.stop();
      bridge = null;
    },
    /** Stops the server and starts it again on the same home and port. */
    restartServer: async () => {
      await server.stop();
      server = await startDevServer(input.port, server.home);
    },
    stop: async () => {
      bridge?.stop();
      await server.stop();
    },
  };
};

export type Computer = Awaited<ReturnType<typeof startComputer>>;

import type { BuildInfo } from "@mp-lb/simplcode-core";

/**
 * Where remote control's relay and phone page are. Releases use the hosted
 * ones; dev builds use the ones `zap up` runs (set in .env.local).
 */
export const remoteAddresses = (build: BuildInfo) =>
  build.kind === "dev"
    ? {
        relayUrl:
          process.env.SIMPLCODE_REMOTE_RELAY_URL ?? "ws://127.0.0.1:4790",
        webUrl:
          process.env.SIMPLCODE_REMOTE_WEB_URL ?? "http://localhost:4791/",
      }
    : {
        relayUrl: "wss://relay.simplcode.mp-lb.dev",
        webUrl: "https://remote.simplcode.mp-lb.dev/",
      };

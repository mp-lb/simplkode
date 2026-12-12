import type { BuildInfo } from "@mp-lb/simplkode-core";

/**
 * Where the server's fleet signs in and meets, as environment for it.
 * Releases use production MAP Lab accounts and the hosted relay and phone
 * page (the server's defaults); dev builds use development accounts and
 * the relay and phone page `zap up` runs (set in .env.local).
 */
export const fleetEnvironment = (build: BuildInfo): NodeJS.ProcessEnv =>
  build.kind === "dev"
    ? {
        SIMPLKODE_ACCOUNTS: "development",
        SIMPLKODE_RELAY_URL:
          process.env.SIMPLKODE_REMOTE_RELAY_URL ?? "ws://127.0.0.1:4790",
        SIMPLKODE_PHONE_URL:
          process.env.SIMPLKODE_REMOTE_WEB_URL ?? "http://localhost:4791/",
      }
    : {};

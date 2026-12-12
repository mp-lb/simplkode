import type { AccountConfig } from "@mp-lb/maplab-accounts";
import { accountConfigs } from "@mp-lb/simplkode-account";

/** Where the fleet signs in and meets, and a test sign-in, if any. */
export interface FleetAddresses {
  readonly account: AccountConfig;
  readonly relayUrl: string;
  /** The phone page. */
  readonly phoneUrl: string;
  /**
   * A fixed relay token, standing in for an account (the fleet harness and
   * tests, with a relay that accepts it).
   */
  readonly testToken: string | null;
}

/**
 * The fleet's addresses, from the environment the server starts in: releases
 * use production MAP Lab accounts and the hosted relay; dev builds set
 * `SIMPLKODE_ACCOUNTS=development` and their own `SIMPLKODE_RELAY_URL` and
 * `SIMPLKODE_PHONE_URL`.
 */
export const fleetAddresses = (env: NodeJS.ProcessEnv): FleetAddresses => {
  const development = env.SIMPLKODE_ACCOUNTS === "development";
  return {
    account: accountConfigs[development ? "development" : "production"],
    relayUrl:
      env.SIMPLKODE_RELAY_URL ??
      (development ? "ws://127.0.0.1:4790" : "wss://relay.simplkode.com"),
    phoneUrl:
      env.SIMPLKODE_PHONE_URL ??
      (development
        ? "http://localhost:4791/"
        : "https://remote.simplkode.com/"),
    testToken: env.SIMPLKODE_FLEET_TEST_TOKEN || null,
  };
};

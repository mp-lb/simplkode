/**
 * Close codes the relay ends a connection with that mean "don't reconnect".
 * `replaced`: a newer connection of the same computer took over (two copies
 * would otherwise take turns forever). `unauthorized`: the token was
 * refused, so the person must sign in again.
 */
export const relayCloseCodes = {
  replaced: 4000,
  unauthorized: 4001,
} as const;

/** The relay's path for connecting: `/v1/connect?role=bridge|phone`. */
export const RELAY_CONNECT_PATH = "/v1/connect";

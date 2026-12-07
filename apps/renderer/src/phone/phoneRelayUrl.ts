/**
 * The relay the phone connects to: the hosted one, or in development the
 * one `zap up` runs on the same computer as this page (VITE_REMOTE_RELAY_PORT).
 */
export const phoneRelayUrl = (): string =>
  import.meta.env.DEV
    ? `ws://${location.hostname}:${import.meta.env.VITE_REMOTE_RELAY_PORT as string}`
    : "wss://relay.simplcode.mp-lb.dev"

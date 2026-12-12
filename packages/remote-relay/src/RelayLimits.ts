/** Limits that keep one person or address from hogging the relay. */
export interface RelayLimits {
  /** Largest message, in bytes. */
  readonly maxMessageBytes: number;
  /**
   * Messages a phone may send per second; more are slowed down, not refused.
   */
  readonly phoneMessagesPerSecond: number;
  /** The same for a computer's bridge or a fleet device, which carry other devices' replies. */
  readonly bridgeMessagesPerSecond: number;
  /** Connections one address may hold at once, signed in or not. */
  readonly connectionsPerAddress: number;
  /** Phones one person may have connected at once (v1). */
  readonly phonesPerUser: number;
  /** Devices one account may have in the fleet, connected or remembered. */
  readonly devicesPerUser: number;
  /** How long a new connection has to sign in. */
  readonly helloTimeoutMs: number;
  /**
   * How long a connection may wait for the other side (a bridge without
   * phones, or a phone without its computer) before it's asked to reconnect.
   */
  readonly waitMs: number;
}

export const defaultRelayLimits: RelayLimits = {
  maxMessageBytes: 1024 * 1024,
  phoneMessagesPerSecond: 200,
  bridgeMessagesPerSecond: 2000,
  connectionsPerAddress: 20,
  phonesPerUser: 10,
  devicesPerUser: 50,
  helloTimeoutMs: 10_000,
  waitMs: 20_000,
};

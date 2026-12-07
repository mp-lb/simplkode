/** Limits that keep one person or address from hogging the relay. */
export interface RelayLimits {
  /** Largest message, in bytes. */
  readonly maxMessageBytes: number;
  /** Messages one connection may send per second. */
  readonly messagesPerSecond: number;
  /** Connections one address may hold at once, signed in or not. */
  readonly connectionsPerAddress: number;
  /** Phones one person may have connected at once. */
  readonly phonesPerUser: number;
  /** How long a new connection has to sign in. */
  readonly helloTimeoutMs: number;
}

export const defaultRelayLimits: RelayLimits = {
  maxMessageBytes: 1024 * 1024,
  messagesPerSecond: 200,
  connectionsPerAddress: 20,
  phonesPerUser: 10,
  helloTimeoutMs: 10_000,
};

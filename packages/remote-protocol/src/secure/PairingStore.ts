/**
 * What the computer keeps for pairing: the PIN, how many pairings have
 * been tried with it, and each paired phone's secret.
 */
export interface PairingStore {
  readonly pin: () => string;
  /** Pairings tried with this PIN that didn't finish. */
  readonly tries: () => number;
  readonly setTries: (tries: number) => void;
  readonly secretOf: (device: string) => Uint8Array | null;
  readonly addPhone: (phone: {
    readonly device: string;
    readonly name: string;
    readonly secret: Uint8Array;
  }) => void;
}

/** Wrong PINs allowed before pairing locks, until a new PIN is made. */
export const MAX_PIN_TRIES = 5;

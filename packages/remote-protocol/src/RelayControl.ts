/**
 * Messages between an end and the relay itself (envelopes have `t`; these
 * have `type`).
 */
export type RelayControl =
  /** End to relay, first: who's signed in (a MAP Lab access token). */
  | { readonly type: "hello"; readonly token: string }
  /**
   * Relay to end: whether the other side is connected now. For a phone,
   * the computer; for the bridge, any phone.
   */
  | { readonly type: "peer"; readonly present: boolean }
  /** Relay to bridge: this phone went, so its streams are over. */
  | { readonly type: "left"; readonly phone: number };

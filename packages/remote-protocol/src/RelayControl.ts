/** Messages the relay itself sends an end, as text (everything else is binary and sealed). */
export type RelayControl =
  /** Whether the other end is connected now. */
  { readonly type: "peer"; readonly present: boolean };

/**
 * The close code the relay gives a connection replaced by a newer one for
 * the same role and channel; that end stops instead of reconnecting, so two
 * copies of an end don't take turns forever.
 */
export const REPLACED_CLOSE_CODE = 4000;

/** The relay's path for joining a channel: `/v1/connect?channel=…&role=…`. */
export const RELAY_CONNECT_PATH = "/v1/connect";

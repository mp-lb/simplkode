/**
 * Remote control as the window sees it. It's available only once both
 * addresses are set (in the debug dialog); a production app without them
 * shows nothing.
 */
export type RemoteState = {
  /** The relay's WebSocket address, or null if not set. */
  readonly relayUrl: string | null;
  /** The phone page's address, or null if not set. */
  readonly webUrl: string | null;
  readonly paired: boolean;
  /** The bridge's connection, or `off` when it isn't running. */
  readonly status:
    | "off"
    | "connecting"
    | "waiting"
    | "connected"
    | "replaced"
    | "closed";
  /** While paired: the link a phone opens to pair, and it as an SVG QR code. */
  readonly link: string | null;
  readonly qrSvg: string | null;
};

/** The preload's `simplcode.remote`: remote control's state, and setting it up. */
export type RemoteBridge = {
  readonly getState: () => Promise<RemoteState>;
  /** Sets the relay and phone page addresses; empty strings clear them. */
  readonly configure: (input: {
    relayUrl: string;
    webUrl: string;
  }) => Promise<void>;
  /** Pairs a phone with a new key: any phone paired before can't connect. */
  readonly pair: () => Promise<void>;
  readonly unpair: () => Promise<void>;
  readonly onState: (listener: (state: RemoteState) => void) => () => void;
};

/**
 * Remote control as the window sees it: whether it's on, and how the
 * computer's link to the relay is doing. It runs while it's on and a
 * MAP Lab account is signed in; phones signed in to the same account
 * reach this computer.
 */
export type RemoteState = {
  readonly enabled: boolean;
  /** The bridge's connection, or `off` when it isn't running. */
  readonly status:
    | "off"
    | "connecting"
    | "waiting"
    | "connected"
    | "replaced"
    | "unauthorized"
    | "closed";
  /** The phone page's address, and it as an SVG QR code. */
  readonly webUrl: string;
  readonly qrSvg: string;
};

/** The preload's `simplcode.remote`: remote control's state, and turning it on and off. */
export type RemoteBridge = {
  readonly getState: () => Promise<RemoteState>;
  readonly setEnabled: (enabled: boolean) => Promise<void>;
  readonly onState: (listener: (state: RemoteState) => void) => () => void;
};

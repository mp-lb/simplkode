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
  /** The PIN a new phone pairs with, once, to talk end-to-end encrypted. */
  readonly pin: string;
  /** Too many wrong PINs: pairing waits for a new PIN. */
  readonly pinLocked: boolean;
  /** The phones paired with this computer, oldest first. */
  readonly phones: ReadonlyArray<PairedPhone>;
};

/** A phone paired with this computer. */
export type PairedPhone = {
  readonly id: string;
  /** How the phone describes itself, such as "iPhone, Safari". */
  readonly name: string;
  /** When it paired, as an ISO timestamp. */
  readonly pairedAt: string;
};

/**
 * The preload's `simplkode.remote`: remote control's state, turning it on
 * and off, and pairing (a new PIN, removing a phone).
 */
export type RemoteBridge = {
  readonly getState: () => Promise<RemoteState>;
  readonly setEnabled: (enabled: boolean) => Promise<void>;
  /** Makes a new PIN, which also unlocks pairing after too many wrong ones. */
  readonly newPin: () => Promise<void>;
  /** Unpairs a phone: it needs the PIN to connect again. */
  readonly removePhone: (id: string) => Promise<void>;
  readonly onState: (listener: (state: RemoteState) => void) => () => void;
};

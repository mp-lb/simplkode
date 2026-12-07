/** The MAP Lab account the desktop app is signed in to, as the window sees it. */
export type AccountState = {
  /** Who's signed in, or null when signed out. */
  readonly user: {
    readonly id: string;
    readonly email: string | null;
    readonly name: string | null;
  } | null;
  /** While a browser sign-in is under way. */
  readonly signingIn: boolean;
  /** Why the last sign-in failed, until the next one. */
  readonly error: string | null;
};

/** The preload's `simplcode.account`: signing in and out of a MAP Lab account. */
export type AccountBridge = {
  readonly getState: () => Promise<AccountState>;
  /** Opens the sign-in page in the browser; resolves once it's done or failed. */
  readonly signIn: () => Promise<void>;
  readonly signOut: () => Promise<void>;
  readonly onState: (listener: (state: AccountState) => void) => () => void;
};

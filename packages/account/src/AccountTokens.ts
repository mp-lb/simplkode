import type { AccountUser } from "./AccountUser.ts";

/** What signing in to a MAP Lab account gives: tokens, refreshed as they expire. */
export interface AccountTokens {
  /** Shown to the relay; a JWT signed by the issuer. */
  readonly accessToken: string;
  readonly refreshToken: string;
  /** When the access token expires, in milliseconds since the epoch. */
  readonly expiresAt: number;
  /** Who signed in, from the ID token. */
  readonly user: AccountUser;
}

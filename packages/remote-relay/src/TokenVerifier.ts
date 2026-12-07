/** Checks a MAP Lab access token: the account's user ID, or null if refused. */
export type TokenVerifier = (token: string) => Promise<string | null>;

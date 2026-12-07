/** Where MAP Lab accounts sign in (an OAuth issuer), and Simplcode's client there. */
export interface AccountConfig {
  /** The issuer's address, such as `https://clerk.forumlabs.net`. */
  readonly issuer: string;
  /** Simplcode's public OAuth client on that issuer. */
  readonly clientId: string;
}

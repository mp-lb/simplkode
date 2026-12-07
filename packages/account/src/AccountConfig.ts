/** Where MAP Lab accounts sign in (an OAuth issuer), and simplkode's client there. */
export interface AccountConfig {
  /** The issuer's address, such as `https://clerk.forumlabs.net`. */
  readonly issuer: string;
  /** simplkode's public OAuth client on that issuer. */
  readonly clientId: string;
}

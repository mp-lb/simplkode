/** The person signed in. */
export interface AccountUser {
  readonly id: string;
  readonly email: string | null;
  readonly name: string | null;
}

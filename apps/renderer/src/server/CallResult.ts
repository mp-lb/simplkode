/** A call's value, or a message for the user saying why it failed. */
export type CallResult<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly message: string }

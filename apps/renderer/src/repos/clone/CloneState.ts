/** Where cloning one repo is at in the clone dialog. */
export type CloneState =
  | { readonly kind: "waiting" | "cloning" | "done" }
  | { readonly kind: "failed"; readonly message: string }

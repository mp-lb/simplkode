/**
 * What `runShellCommand` reports: some output (stdout and stderr,
 * interleaved, as text), then how it ended. `exited` carries the command's
 * exit code; `failed` means it couldn't be run at all, or its end couldn't
 * be read.
 */
export type CommandEvent =
  | { readonly _tag: "output"; readonly text: string }
  | { readonly _tag: "exited"; readonly code: number }
  | { readonly _tag: "failed"; readonly message: string };

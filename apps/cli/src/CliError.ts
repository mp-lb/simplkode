/** A failure the CLI explains to the user in one message, then exits non-zero. */
export class CliError extends Error {
  override readonly name = "CliError";
}

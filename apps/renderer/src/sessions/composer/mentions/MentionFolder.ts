/** A repo or working folder searchable for `@` file mentions and project skills. */
export type MentionFolder = {
  /** Absolute path or `~/…` path passed to the server. */
  readonly path: string
  /** Short name shown when a chat has more than one folder (typically the repo slug). */
  readonly label: string
}

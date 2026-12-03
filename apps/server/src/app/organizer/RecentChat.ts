/** A recent chat as the organizer is shown it. */
export type RecentChat = {
  readonly label: string;
  readonly tags: ReadonlyArray<string>;
  /** The slugs of the repos it works on. */
  readonly repos: ReadonlyArray<string>;
};

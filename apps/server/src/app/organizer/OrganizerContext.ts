import type { RecentChat } from "./RecentChat.ts";

/** Everything the organizer's prompt is built from. */
export type OrganizerContext = {
  /** The user's organizer instructions. */
  readonly instructions: string;
  /** The new chat's message so far. */
  readonly message: string;
  readonly repos: ReadonlyArray<{
    readonly slug: string;
    readonly description: string;
    readonly tags: ReadonlyArray<string>;
  }>;
  readonly tagsInUse: ReadonlyArray<string>;
  readonly recent: ReadonlyArray<RecentChat>;
  /** The agents ready to run with, and the models each offers. */
  readonly providers: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly models: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
    }>;
  }>;
  /** What the user has set themselves, or null where the organizer picks. */
  readonly chosen: OrganizerFields;
  /**
   * What the organizer picked last time, for the fields it still picks;
   * null where it picked nothing.
   */
  readonly previous: OrganizerFields;
};

/** A value for each field the organizer picks, or null for none. */
type OrganizerFields = {
  readonly label: string | null;
  readonly tags: ReadonlyArray<string> | null;
  readonly repos: ReadonlyArray<string> | null;
  readonly worktrees: boolean | null;
  readonly model: {
    readonly provider: string;
    readonly model: string;
  } | null;
  readonly notes: string | null;
};

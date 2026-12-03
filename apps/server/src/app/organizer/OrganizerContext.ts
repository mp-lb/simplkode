import type { RecentChat } from "./RecentChat.ts";

/** Everything the organizer's prompt is built from. */
export type OrganizerContext = {
  /** The user's organizer instructions. */
  readonly instructions: string;
  /** The new chat's message so far. */
  readonly message: string;
  readonly repos: ReadonlyArray<{
    readonly slug: string;
    readonly tags: ReadonlyArray<string>;
  }>;
  readonly tagsInUse: ReadonlyArray<string>;
  readonly recent: ReadonlyArray<RecentChat>;
  /** What the user has set themselves, or null where the organizer picks. */
  readonly chosen: {
    readonly label: string | null;
    readonly tags: ReadonlyArray<string> | null;
    readonly repos: ReadonlyArray<string> | null;
    readonly worktrees: boolean | null;
  };
};

import type { RepoType } from "./RepoType.ts";

/** What everyone (server and clients) knows about a repo type. */
export interface RepoTypeTraits {
  /** Its name for the user, such as `GitHub`. */
  readonly label: string;
  /** Whether its repos have a remote URL, where they're pushed to. */
  readonly remote: boolean;
  /**
   * Whether its repos can have Git worktrees. A session asked to work in
   * worktrees works in a repo without them in place.
   */
  readonly worktrees: boolean;
}

/** Each repo type's traits; how a type does its work is its driver's. */
export const repoTypeTraits: Readonly<Record<RepoType, RepoTypeTraits>> = {
  github: { label: "GitHub", remote: true, worktrees: true },
  folder: { label: "Plain folder", remote: false, worktrees: false },
};

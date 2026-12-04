import type { RepoType } from "./RepoType.ts";

/** What everyone knows about a repo type's remote, where its repos are pushed to. */
export interface RemoteTraits {
  /** The remote's name for the user, such as `GitHub repo`. */
  readonly label: string;
  /** An example remote, in the type's own form, such as `acme/my-app`. */
  readonly example: string;
  /** The remote's page in the browser. */
  readonly webUrl: (remote: string) => string;
}

/** What everyone (server and clients) knows about a repo type. */
export interface RepoTypeTraits {
  /** Its name for the user, such as `GitHub`. */
  readonly label: string;
  /** Its remote, or null if its repos have none. */
  readonly remote: RemoteTraits | null;
  /**
   * Whether its repos can have Git worktrees. A session asked to work in
   * worktrees works in a repo without them in place.
   */
  readonly worktrees: boolean;
}

/** Each repo type's traits; how a type does its work is its driver's. */
export const repoTypeTraits: Readonly<Record<RepoType, RepoTypeTraits>> = {
  github: {
    label: "GitHub",
    remote: {
      label: "GitHub repo",
      example: "acme/my-app",
      webUrl: (remote) => `https://github.com/${remote}`,
    },
    worktrees: true,
  },
  folder: { label: "Plain folder", remote: null, worktrees: false },
};

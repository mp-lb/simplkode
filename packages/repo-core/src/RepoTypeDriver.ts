import type { RepoType } from "@mp-lb/simplcode-app";
import type * as Effect from "effect/Effect";
import type { RepoNotRecognized } from "./RepoNotRecognized.ts";

/**
 * One repo type: how and where a repo's code is stored, such as Git on
 * GitHub. Each type does the same job, storing a project, in its own way.
 * Its package implements this and never imports the server, which
 * registers every type (see `apps/server/src/app/repos/repoTypes.ts`).
 */
export interface RepoTypeDriver {
  /** The type's id, as repos store it. */
  readonly type: RepoType;
  /** The type's name for the user, such as `GitHub`. */
  readonly label: string;
  /** Why `remoteUrl` isn't a repo of this type's address, or null if it is. */
  readonly remoteProblem: (remoteUrl: string) => string | null;
  /**
   * The remote URL of the checkout at `folder`, if it's a standard checkout
   * of this type; otherwise why it isn't. Anything unusual fails.
   */
  readonly recognize: (
    folder: string,
  ) => Effect.Effect<{ readonly remoteUrl: string }, RepoNotRecognized>;
}

import type { RepoType } from "@mp-lb/simplcode-app";
import type * as Effect from "effect/Effect";
import type { RepoCloneFailed } from "./RepoCloneFailed.ts";
import type { RepoNotRecognized } from "./RepoNotRecognized.ts";

/**
 * One repo type: how and where a repo's code is stored, such as Git on
 * GitHub. Each type does the same job, storing a project, in its own way.
 * A type with its own dependencies (such as Git) implements this in its own
 * package, which never imports the server; the server registers every type
 * (see `apps/server/src/app/repos/repoTypes.ts`).
 */
export interface RepoTypeDriver {
  /** The type's id, as repos store it. */
  readonly type: RepoType;
  /**
   * Why `remote` (null for none) doesn't fit a repo of this type, or null
   * if it does. Each type has its own form of remote, such as `acme/app`.
   */
  readonly remoteProblem: (remote: string | null) => string | null;
  /**
   * The remote of the checkout at `folder`, if it's a standard checkout
   * of this type; otherwise why it isn't. Anything unusual fails. Left out
   * for a type that's only added by hand, such as a plain folder, which
   * any folder would be.
   */
  readonly recognize?: (
    folder: string,
  ) => Effect.Effect<{ readonly remote: string }, RepoNotRecognized>;
  /**
   * Clones the repo at `remote` into `folder`, a path that doesn't exist yet
   * (its parent folders are made). Left out for a type with nothing to
   * clone, such as a plain folder.
   */
  readonly clone?: (
    remote: string,
    folder: string,
  ) => Effect.Effect<void, RepoCloneFailed>;
}

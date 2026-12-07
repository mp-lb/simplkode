import { cloneRepo } from "@mp-lb/simplcode-git";
import { RepoCloneFailed } from "@mp-lb/simplcode-repo-core";
import * as Effect from "effect/Effect";

/**
 * Clones the GitHub repo `remote` (`owner/repo`) into `folder` over HTTPS,
 * which works for public repos as is and for private ones through Git's
 * credential helper (such as `gh auth setup-git`).
 */
export const cloneGithubRepo = (remote: string, folder: string) =>
  cloneRepo(`https://github.com/${remote}.git`, folder).pipe(
    Effect.mapError((error) => new RepoCloneFailed({ message: error.message })),
  );

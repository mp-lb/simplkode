import type { RepoContent } from "./Repo.ts";
import { repoTypeTraits } from "./repoTypeTraits.ts";

/** The page in the browser for `repo`'s remote, or null if it has none. */
export const repoWebUrl = (
  repo: Pick<RepoContent, "type" | "remote">,
): string | null => {
  const traits = repoTypeTraits[repo.type].remote;
  return traits && repo.remote !== null ? traits.webUrl(repo.remote) : null;
};

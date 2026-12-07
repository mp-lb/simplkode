import { useRepos } from "../../repos/useRepos"
import { reposAddedText } from "./reposAddedText"

/** How many repos are added. */
export function AddReposSummary() {
  return reposAddedText(useRepos().length)
}

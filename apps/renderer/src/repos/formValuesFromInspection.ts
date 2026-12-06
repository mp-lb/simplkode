import { type InspectedRepoPath, tagPattern } from "@mp-lb/simplcode-app"
import type { RepoFormValues } from "./RepoFormValues"

/**
 * The repo form's starting values for the folder at `localPath`: what
 * inspecting it found, or, when it couldn't tell, a GitHub repo slugged
 * after the folder's name (if that can be a slug) for the user to fill in.
 */
export function formValuesFromInspection(
  localPath: string,
  inspected: InspectedRepoPath
): RepoFormValues {
  if (inspected.repo)
    return {
      ...inspected.repo,
      localPath,
      remote: inspected.repo.remote ?? "",
    }

  const name =
    localPath
      .replace(/[/\\]+$/, "")
      .split(/[/\\]/)
      .pop() ?? ""

  return {
    type: "github",
    slug: tagPattern.test(name) ? name : "",
    localPath,
    remote: "",
    emoji: "",
    description: "",
    tags: [],
    setupCommand: "",
  }
}

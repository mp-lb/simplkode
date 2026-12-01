import { useAppSettings } from "../appSettings/useAppSettings"
import { FoundRepoList } from "../repos/FoundRepoList"
import { useFoundRepos } from "../repos/useFoundRepos"
import { useRepos } from "../repos/useRepos"
import { ReposSettings } from "../settings/ReposSettings"

/**
 * Sets the repos and worktrees folders, then offers the repos already in
 * the repos folder. Changing the folder looks again.
 */
export function ReposStep() {
  const repos = useRepos()
  const folder = useAppSettings()?.reposFolder ?? null
  const found = useFoundRepos(repos, folder)

  return (
    <div className="flex flex-col gap-6">
      <ReposSettings />
      <p className="text-muted-foreground">
        {repos.length === 0
          ? "No repos added yet."
          : `${repos.length} ${repos.length === 1 ? "repo" : "repos"} added.`}
      </p>
      <FoundRepoList found={found} />
    </div>
  )
}

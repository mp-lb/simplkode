import { Spinner } from "@/components/Spinner"
import { useAppSettings } from "../../appSettings/useAppSettings"
import { FoundRepoList } from "../../repos/FoundRepoList"
import { useFoundRepos } from "../../repos/useFoundRepos"
import { useRepos } from "../../repos/useRepos"
import { StepActions } from "../StepActions"
import { reposAddedText } from "./reposAddedText"

/**
 * Offers the repos already in the repos folder, to add all at once or one
 * by one, or none: Continue either way.
 */
export function AddReposStep({ onDone }: { onDone: () => void }) {
  const repos = useRepos()
  const folder = useAppSettings()?.reposFolder ?? null
  const found = useFoundRepos(repos, folder)

  return (
    <div className="flex flex-col gap-4">
      {!found ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner label="Looking for repos" className="size-4" />
          Looking for repos…
        </div>
      ) : !found.exists ? (
        <p className="text-muted-foreground">
          {found.folder} doesn't exist yet, so there's nothing to add. New repos
          will go there.
        </p>
      ) : found.repos.length === 0 ? (
        <p className="text-muted-foreground">
          No repos in {found.folder} yet. You can add repos any time from Repos
          in the toolbar.
        </p>
      ) : (
        <>
          <FoundRepoList found={found} />
          {repos.length > 0 ? (
            <p className="text-muted-foreground">
              {reposAddedText(repos.length)}.
            </p>
          ) : null}
        </>
      )}
      <StepActions onContinue={onDone} />
    </div>
  )
}

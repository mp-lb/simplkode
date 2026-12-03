import {
  repoTypeTraits,
  type Repo,
  type RepoContent,
} from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useAppSettings } from "../appSettings/useAppSettings"
import { TagsField } from "../sessions/tags/TagsField"
import { defaultLocalPath } from "./defaultLocalPath"
import { RepoField } from "./RepoField"
import type { RepoFormValues } from "./RepoFormValues"
import { repoFormProblems } from "./repoFormProblems"
import { RepoTypeField } from "./RepoTypeField"
import { useRepoActions } from "./useRepoActions"

const blank: RepoFormValues = {
  type: "github",
  slug: "",
  localPath: "",
  remoteUrl: "",
  tags: [],
  setupCommand: "",
}

/**
 * Adds a repo, or edits or deletes `repo`. A new repo's local path follows
 * `<repos folder>/<slug>` until it's edited. Problems show once saving is
 * tried; `onDone` runs once it's saved, deleted or cancelled.
 */
export function RepoForm({
  repo,
  repos,
  onDone,
}: {
  repo: Repo | null
  repos: ReadonlyArray<Repo>
  onDone: () => void
}) {
  const actions = useRepoActions()
  const id = repo?.id ?? null
  const reposFolder = useAppSettings()?.reposFolder ?? null

  const [values, setValues] = useState<RepoFormValues>(
    repo ? { ...repo, remoteUrl: repo.remoteUrl ?? "" } : blank
  )

  const { remote: hasRemote, worktrees } = repoTypeTraits[values.type]
  // A new repo's path follows its slug until the user types their own.
  const [pathEdited, setPathEdited] = useState(repo !== null)

  const localPath = pathEdited
    ? values.localPath
    : defaultLocalPath(reposFolder, values.slug)

  const current = { ...values, localPath }
  const [tried, setTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const problems = tried ? repoFormProblems(current, id, repos) : {}

  const set =
    (field: "slug" | "localPath" | "remoteUrl" | "setupCommand") =>
    (value: string) =>
      setValues((current) => ({ ...current, [field]: value }))

  const finish = async (call: Promise<{ ok: boolean; message?: string }>) => {
    const result = await call
    if (result.ok) onDone()
    else setFailure(result.message ?? null)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        if (Object.keys(repoFormProblems(current, id, repos)).length > 0) return

        const content: RepoContent = {
          slug: current.slug.trim(),
          localPath: current.localPath.trim(),
          remoteUrl: hasRemote ? current.remoteUrl.trim() : null,
          type: current.type,
          tags: current.tags,
          // Setup runs only in worktrees; a type without them keeps none.
          setupCommand: worktrees ? current.setupCommand.trim() : "",
        }

        void finish(
          repo ? actions.update(repo.id, content) : actions.create(content)
        )
      }}
    >
      <RepoTypeField
        value={values.type}
        onChange={(type) => setValues((current) => ({ ...current, type }))}
      />
      <RepoField
        id="repo-slug"
        label="Slug"
        placeholder="my-app"
        autoFocus
        value={values.slug}
        problem={problems.slug}
        onChange={set("slug")}
      />
      <RepoField
        id="repo-local-path"
        label="Local path"
        placeholder={defaultLocalPath(reposFolder, "my-app") || "~/Work/my-app"}
        value={localPath}
        problem={problems.localPath}
        onChange={(value) => {
          setPathEdited(true)
          set("localPath")(value)
        }}
      />
      {hasRemote ? (
        <RepoField
          id="repo-remote-url"
          label="Remote URL"
          placeholder="https://github.com/acme/my-app"
          value={values.remoteUrl}
          problem={problems.remoteUrl}
          onChange={set("remoteUrl")}
        />
      ) : null}
      {worktrees ? (
        <RepoField
          id="repo-setup-command"
          label="Worktree setup command"
          placeholder="pnpm install"
          hint="Runs in each new worktree before the agent starts. Leave it empty to skip setup."
          value={values.setupCommand}
          problem={undefined}
          onChange={set("setupCommand")}
        />
      ) : null}
      <div className="flex flex-col gap-1.5">
        <Label>Tags</Label>
        <TagsField
          autoFocus={false}
          tags={values.tags}
          onChange={(tags) => setValues((current) => ({ ...current, tags }))}
        />
      </div>
      {failure ? (
        <p role="alert" className="text-destructive">
          {failure}
        </p>
      ) : null}
      <DialogFooter>
        {repo ? (
          <Button
            type="button"
            variant="destructive"
            className="sm:mr-auto"
            onClick={() =>
              confirmDelete
                ? void finish(actions.remove(repo.id))
                : setConfirmDelete(true)
            }
          >
            {confirmDelete ? "Confirm delete" : "Delete"}
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{repo ? "Save" : "Add repo"}</Button>
      </DialogFooter>
    </form>
  )
}

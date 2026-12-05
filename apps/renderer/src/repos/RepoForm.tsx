import {
  REPO_CONFIG_RELATIVE_PATH,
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
import { RepoConfigNotice } from "./RepoConfigNotice"
import { RepoField } from "./RepoField"
import type { RepoFormValues } from "./RepoFormValues"
import { repoConfigHints } from "./repoConfigHints"
import { repoFormProblems } from "./repoFormProblems"
import { RepoTypeField } from "./RepoTypeField"
import { useRepoActions } from "./useRepoActions"
import { useRepoConfig } from "./useRepoConfig"

const blank: RepoFormValues = {
  type: "github",
  slug: "",
  localPath: "",
  remote: "",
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
  const repoConfig = useRepoConfig(id)

  const fileConfig =
    repoConfig.status?._tag === "loaded" ? repoConfig.status.config : null

  const [values, setValues] = useState<RepoFormValues>(
    repo ? { ...repo, remote: repo.remote ?? "" } : blank
  )

  const { remote, worktrees } = repoTypeTraits[values.type]
  // A new repo's path follows its slug until the user types their own.
  const [pathEdited, setPathEdited] = useState(repo !== null)

  const localPath = pathEdited
    ? values.localPath
    : defaultLocalPath(reposFolder, values.slug)

  const current = { ...values, localPath }
  const [tried, setTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [flushing, setFlushing] = useState(false)
  const [flushed, setFlushed] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const problems = tried ? repoFormProblems(current, id, repos) : {}
  const hints = repoConfigHints(fileConfig, current)

  const set =
    (field: "slug" | "localPath" | "remote" | "setupCommand") =>
    (value: string) => {
      setFlushed(false)
      setValues((current) => ({ ...current, [field]: value }))
    }

  const buildContent = (): RepoContent => ({
    slug: current.slug.trim(),
    localPath: current.localPath.trim(),
    remote: remote ? current.remote.trim() : null,
    type: current.type,
    tags: current.tags,
    // Setup runs only in worktrees; a type without them keeps none.
    setupCommand: worktrees ? current.setupCommand.trim() : "",
  })

  const finish = async (call: Promise<{ ok: boolean; message?: string }>) => {
    const result = await call
    if (result.ok) onDone()
    else setFailure(result.message ?? null)
  }

  const flushToFile = async () => {
    if (!repo) return
    setTried(true)
    if (Object.keys(repoFormProblems(current, id, repos)).length > 0) return

    setFlushing(true)
    setFailure(null)
    setFlushed(false)
    const saved = await actions.update(repo.id, buildContent())

    if (!saved.ok) {
      setFlushing(false)
      setFailure(saved.message ?? null)
      return
    }

    const result = await actions.flushConfig(repo.id)
    setFlushing(false)

    if (result.ok) {
      setFlushed(true)
      repoConfig.refresh()
    } else {
      setFailure(result.message ?? null)
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        if (Object.keys(repoFormProblems(current, id, repos)).length > 0) return

        const content = buildContent()
        void finish(
          repo ? actions.update(repo.id, content) : actions.create(content)
        )
      }}
    >
      <RepoConfigNotice status={repoConfig.status} />
      <RepoTypeField
        value={values.type}
        onChange={(type) => {
          setFlushed(false)
          setValues((current) => ({ ...current, type }))
        }}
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
      {remote ? (
        <RepoField
          id="repo-remote"
          label={remote.label}
          placeholder={remote.example}
          value={values.remote}
          problem={problems.remote}
          onChange={set("remote")}
        />
      ) : null}
      {worktrees ? (
        <RepoField
          id="repo-setup-command"
          label="Worktree setup command"
          placeholder={hints.setupPlaceholder}
          hint={hints.setupHint}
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
          onChange={(tags) => {
            setFlushed(false)
            setValues((current) => ({ ...current, tags }))
          }}
        />
        {hints.tagsHint ? (
          <p className="text-muted-foreground">{hints.tagsHint}</p>
        ) : null}
      </div>
      {flushed ? (
        <p role="status" className="text-muted-foreground">
          Wrote <code>{REPO_CONFIG_RELATIVE_PATH}</code>.
        </p>
      ) : null}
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
        {repo ? (
          <Button
            type="button"
            variant="outline"
            disabled={flushing}
            onClick={() => void flushToFile()}
          >
            {flushing ? "Writing…" : "Write config.yaml"}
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

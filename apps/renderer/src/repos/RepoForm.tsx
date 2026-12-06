import {
  REPO_CONFIG_RELATIVE_PATH,
  REPO_DESCRIPTION_MAX_LENGTH,
  repoTypeTraits,
  type Repo,
  type RepoConfigStatus,
  type RepoContent,
} from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { useAppSettings } from "../appSettings/useAppSettings"
import { defaultLocalPath } from "./defaultLocalPath"
import { LocalPathSummary } from "./LocalPathSummary"
import { RepoConfigNotice } from "./RepoConfigNotice"
import { RepoEmojiField } from "./RepoEmojiField"
import { RepoField } from "./RepoField"
import { RepoTagsField } from "./RepoTagsField"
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
  emoji: "",
  description: "",
  tags: [],
  setupCommand: "",
}

/** A new repo's folder, as inspected before the rest of the form shows. */
export type AddedFolder = {
  readonly values: RepoFormValues
  readonly config: RepoConfigStatus
  /** Why the folder couldn't be read as a repo, for the user to fix by hand. */
  readonly problem: string | null
}

/**
 * Edits or deletes `repo`, or adds the repo in `added`'s folder, starting
 * from what was read from it; its path is changed with `onChangePath`.
 * Problems show once saving is tried; `onDone` runs once it's saved,
 * deleted or cancelled.
 */
export function RepoForm({
  repo,
  added,
  repos,
  onChangePath,
  onDone,
}: {
  repo: Repo | null
  added: AddedFolder | null
  repos: ReadonlyArray<Repo>
  onChangePath?: () => void
  onDone: () => void
}) {
  const actions = useRepoActions()
  const id = repo?.id ?? null
  const reposFolder = useAppSettings()?.reposFolder ?? null
  const repoConfig = useRepoConfig(id)
  const configStatus = repo ? repoConfig.status : (added?.config ?? null)

  const fileConfig =
    configStatus?._tag === "loaded" ? configStatus.config : null

  const [values, setValues] = useState<RepoFormValues>(
    repo ? { ...repo, remote: repo.remote ?? "" } : (added?.values ?? blank)
  )

  const { remote, worktrees } = repoTypeTraits[values.type]
  const [tried, setTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [flushing, setFlushing] = useState(false)
  const [flushed, setFlushed] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const problems = tried ? repoFormProblems(values, id, repos) : {}
  const hints = repoConfigHints(fileConfig, values)

  const set =
    (
      field:
        | "slug"
        | "localPath"
        | "remote"
        | "emoji"
        | "description"
        | "setupCommand"
    ) =>
    (value: string) => {
      setFlushed(false)
      setValues((current) => ({ ...current, [field]: value }))
    }

  const buildContent = (): RepoContent => ({
    slug: values.slug.trim(),
    localPath: values.localPath.trim(),
    remote: remote ? values.remote.trim() : null,
    type: values.type,
    emoji: values.emoji,
    description: values.description.trim(),
    tags: values.tags,
    // Setup runs only in worktrees; a type without them keeps none.
    setupCommand: worktrees ? values.setupCommand.trim() : "",
  })

  const finish = async (call: Promise<{ ok: boolean; message?: string }>) => {
    const result = await call
    if (result.ok) onDone()
    else setFailure(result.message ?? null)
  }

  const flushToFile = async () => {
    if (!repo) return
    setTried(true)
    if (Object.keys(repoFormProblems(values, id, repos)).length > 0) return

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
        if (Object.keys(repoFormProblems(values, id, repos)).length > 0) return

        const content = buildContent()
        void finish(
          repo ? actions.update(repo.id, content) : actions.create(content)
        )
      }}
    >
      {added?.problem ? (
        <p className="text-muted-foreground">
          {added.problem} Fill in its details below.
        </p>
      ) : null}
      <RepoConfigNotice status={configStatus} />
      {repo ? null : (
        <LocalPathSummary
          localPath={values.localPath}
          onChange={onChangePath}
        />
      )}
      <RepoTypeField
        value={values.type}
        onChange={(type) => {
          setFlushed(false)
          setValues((current) => ({ ...current, type }))
        }}
      />
      <div className="flex items-start gap-3">
        <RepoEmojiField
          value={values.emoji}
          fileEmoji={fileConfig?.emoji ?? ""}
          onChange={set("emoji")}
        />
        <div className="min-w-0 flex-1">
          <RepoField
            id="repo-slug"
            label="Slug"
            placeholder="my-app"
            autoFocus={repo !== null || values.slug === ""}
            value={values.slug}
            problem={problems.slug}
            onChange={set("slug")}
          />
        </div>
      </div>
      {repo ? (
        <RepoField
          id="repo-local-path"
          label="Local path"
          placeholder={
            defaultLocalPath(reposFolder, "my-app") || "~/Work/my-app"
          }
          value={values.localPath}
          problem={problems.localPath}
          onChange={set("localPath")}
        />
      ) : null}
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
      <RepoField
        id="repo-description"
        label="Description"
        placeholder={hints.descriptionPlaceholder}
        hint={hints.descriptionHint}
        maxLength={REPO_DESCRIPTION_MAX_LENGTH}
        value={values.description}
        problem={undefined}
        onChange={set("description")}
      />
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
      <RepoTagsField
        tags={values.tags}
        hint={hints.tagsHint}
        onChange={(tags) => {
          setFlushed(false)
          setValues((current) => ({ ...current, tags }))
        }}
      />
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
        <Button type="submit" autoFocus={repo === null && values.slug !== ""}>
          {repo ? "Save" : "Add repo"}
        </Button>
      </DialogFooter>
    </form>
  )
}

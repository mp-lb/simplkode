import type { Repo } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { TagsField } from "../sessions/tags/TagsField"
import { RepoField } from "./RepoField"
import type { RepoFormValues } from "./RepoFormValues"
import { repoFormProblems } from "./repoFormProblems"
import { useRepoActions } from "./useRepoActions"

const blank: RepoFormValues = {
  slug: "",
  localPath: "",
  remoteUrl: "",
  tags: [],
}

/**
 * Adds a repo, or edits or deletes `repo`. Problems show once saving is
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
  const [id] = useState(() => repo?.id ?? crypto.randomUUID())
  const [values, setValues] = useState<RepoFormValues>(repo ?? blank)
  const [tried, setTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const problems = tried ? repoFormProblems(values, id, repos) : {}

  const set = (field: keyof RepoFormValues) => (value: string) =>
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
        if (Object.keys(repoFormProblems(values, id, repos)).length > 0) return
        void finish(
          actions.save(id, {
            slug: values.slug.trim(),
            localPath: values.localPath.trim(),
            remoteUrl: values.remoteUrl.trim(),
            type: "GitHub",
            tags: values.tags,
          })
        )
      }}
    >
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
        placeholder="~/Work/my-app"
        value={values.localPath}
        problem={problems.localPath}
        onChange={set("localPath")}
      />
      <RepoField
        id="repo-remote-url"
        label="Remote URL"
        placeholder="https://github.com/acme/my-app"
        value={values.remoteUrl}
        problem={problems.remoteUrl}
        onChange={set("remoteUrl")}
      />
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

import {
  type DataExport,
  REPO_CONFIG_RELATIVE_PATH,
  type Repo,
  type RepoId,
  type RepoImportPlan,
} from "@mp-lb/simplkode-app"
import { useAtom, useSetAtom } from "jotai"
import { useCallback, useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { gitDialogAtom } from "../git/gitDialogAtom"
import { useGitEnabled } from "../git/useGitEnabled"
import type { CallResult } from "../server/CallResult"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { useAppSettings } from "../appSettings/useAppSettings"
import { AddRepo } from "./AddRepo"
import { DeleteRepoDialog } from "./DeleteRepoDialog"
import { FoundRepoList } from "./FoundRepoList"
import { RepoForm } from "./RepoForm"
import { RepoList } from "./RepoList"
import { RepoSearch } from "./RepoSearch"
import { searchRepos } from "./searchRepos"
import { useRepoActions } from "./useRepoActions"
import { useFoundRepos } from "./useFoundRepos"
import { useRepos } from "./useRepos"
import { downloadJson } from "./transfer/downloadJson"
import { ImportReposDialog } from "./transfer/ImportReposDialog"
import { readRepoExport } from "./transfer/readRepoExport"
import { NewWorktreeDialog } from "./worktrees/NewWorktreeDialog"
import { WorktreesDialog } from "./worktrees/WorktreesDialog"

/** What the dialog shows: the list, or the form for a new repo or one being edited. */
type View = { kind: "list" } | { kind: "form"; repoId: RepoId | null }

/** A repo's worktree dialog open over the repos, if any. */
type WorktreeView = { kind: "new" | "list"; repo: Repo } | null

/** What the last action from a repo's menu came to, shown over the list. */
type Notice = { text: string; failed: boolean } | null

/** A repo export chosen for import, waiting on the user's confirmation. */
type Importing = { data: DataExport; filename: string } | null

/** The file a repo export is saved as. */
const EXPORT_FILENAME = "simplkode-repos.json"

const describeImport = (plan: RepoImportPlan) =>
  `Imported repos: ${plan.added.length} added, ${plan.updated.length} updated, ${plan.removed.length} deleted.`

/**
 * Lists the user's repos and adds, edits, pins, deletes, exports and imports
 * them, clones ones missing from this machine, and opens git on one.
 */
export function ReposDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [view, setView] = useState<View>({ kind: "list" })
  const [worktreeView, setWorktreeView] = useState<WorktreeView>(null)
  const [deleting, setDeleting] = useState<Repo | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [importing, setImporting] = useState<Importing>(null)
  const [missing, setMissing] = useState<ReadonlySet<RepoId>>(new Set())
  const actions = useRepoActions()
  const openGit = useSetAtom(gitDialogAtom)
  const gitEnabled = useGitEnabled()
  const [query, setQuery] = useState("")
  const repos = useRepos()
  const folder = useAppSettings()?.reposFolder ?? null
  // Only looked up while the dialog is open.
  const found = useFoundRepos(repos, open === "repos" ? folder : null)
  const matches = searchRepos(repos, found, query)

  const editing =
    view.kind === "form" && view.repoId !== null
      ? (repos.find((repo) => repo.id === view.repoId) ?? null)
      : null

  const isOpen = open === "repos"
  const { refresh, missing: findMissing } = actions

  const refreshMissing = useCallback(
    () =>
      findMissing().then((result) => {
        if (result.ok) setMissing(new Set(result.value.map((repo) => repo.id)))
      }),
    [findMissing]
  )

  // Repo files aren't watched: read them again whenever the list or a repo's
  // form opens, so edits made on disk show, and see which repos aren't here.
  useEffect(() => {
    if (!isOpen) return
    void refresh()
    void refreshMissing()
  }, [isOpen, view, refresh, refreshMissing])

  const report = (repo: Repo, done: string, result: CallResult<void>) =>
    setNotice(
      result.ok
        ? { text: `${repo.slug}: ${done}`, failed: false }
        : { text: `${repo.slug}: ${result.message}`, failed: true }
    )

  const clone = async (repo: Repo) => {
    setNotice({ text: `${repo.slug}: cloning…`, failed: false })
    report(repo, "cloned.", await actions.clone(repo.id))
    await refreshMissing()
  }

  const close = () => {
    setOpen(null)
    setView({ kind: "list" })
    setQuery("")
    setNotice(null)
  }

  const exportAll = async () => {
    const result = await actions.exportAll()
    if (!result.ok) return setNotice({ text: result.message, failed: true })
    downloadJson(result.value, EXPORT_FILENAME)
    setNotice({
      text: `Exported ${result.value.repos.length} repos to ${EXPORT_FILENAME}.`,
      failed: false,
    })
  }

  const chooseImport = async (file: File) => {
    const read = readRepoExport(await file.text())
    if (read.ok) setImporting({ data: read.value, filename: file.name })
    else setNotice({ text: read.message, failed: true })
  }

  const title =
    view.kind === "list" ? "Repos" : editing ? editing.slug : "Add repo"

  return (
    <Dialog
      open={open === "repos"}
      onOpenChange={(next) => {
        if (next) setOpen("repos")
        else close()
      }}
    >
      <DialogContent size="full">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            The code repositories simplkode knows about.
          </DialogDescription>
        </DialogHeader>
        {view.kind === "list" ? (
          <>
            <RepoSearch query={query} onChange={setQuery} />
            {notice ? (
              <p
                role={notice.failed ? "alert" : "status"}
                className={
                  notice.failed ? "text-destructive" : "text-muted-foreground"
                }
              >
                {notice.text}
              </p>
            ) : null}
            <RepoList
              repos={matches.repos}
              searching={query.trim() !== ""}
              missing={missing}
              onEdit={(repo) => setView({ kind: "form", repoId: repo.id })}
              onAdd={() => setView({ kind: "form", repoId: null })}
              onExport={() => void exportAll()}
              onImport={(file) => void chooseImport(file)}
              onNewWorktree={(repo) => setWorktreeView({ kind: "new", repo })}
              onShowWorktrees={(repo) =>
                setWorktreeView({ kind: "list", repo })
              }
              onClone={(repo) => void clone(repo)}
              onGit={
                gitEnabled
                  ? (repo) => {
                      close()
                      openGit({ _tag: "repo", repoId: repo.id })
                    }
                  : null
              }
              onPin={(repo, pinned) =>
                void actions.pin(repo.id, pinned).then((result) => {
                  if (!result.ok) report(repo, "", result)
                })
              }
              onWriteConfig={(repo) =>
                void actions
                  .flushConfig(repo.id)
                  .then((result) =>
                    report(repo, `wrote ${REPO_CONFIG_RELATIVE_PATH}.`, result)
                  )
              }
              onDelete={setDeleting}
            />
            <FoundRepoList
              found={matches.found}
              onChangeFolder={() => setOpen("settings")}
            />
          </>
        ) : (
          <div className="w-full max-w-md">
            {view.repoId === null ? (
              <AddRepo repos={repos} onDone={() => setView({ kind: "list" })} />
            ) : editing ? (
              <RepoForm
                key={editing.id}
                repo={editing}
                added={null}
                repos={repos}
                onDone={() => setView({ kind: "list" })}
              />
            ) : null}
          </div>
        )}
        {importing ? (
          <ImportReposDialog
            data={importing.data}
            filename={importing.filename}
            onClose={() => setImporting(null)}
            onImported={(plan) => {
              setImporting(null)
              setNotice({ text: describeImport(plan), failed: false })
            }}
          />
        ) : null}
        {deleting ? (
          <DeleteRepoDialog repo={deleting} onClose={() => setDeleting(null)} />
        ) : null}
        {worktreeView?.kind === "new" ? (
          <NewWorktreeDialog
            repo={worktreeView.repo}
            onClose={() => setWorktreeView(null)}
            onCreated={() =>
              setWorktreeView({ kind: "list", repo: worktreeView.repo })
            }
          />
        ) : null}
        {worktreeView?.kind === "list" ? (
          <WorktreesDialog
            repo={worktreeView.repo}
            onClose={() => setWorktreeView(null)}
            onNew={() =>
              setWorktreeView({ kind: "new", repo: worktreeView.repo })
            }
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

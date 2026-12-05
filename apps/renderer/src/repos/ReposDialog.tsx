import { REPO_CONFIG_RELATIVE_PATH, type Repo } from "@mp-lb/simplcode-app"
import { useAtom } from "jotai"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { CallResult } from "../server/callSessions"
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
import { NewWorktreeDialog } from "./worktrees/NewWorktreeDialog"
import { WorktreesDialog } from "./worktrees/WorktreesDialog"

/** What the dialog shows: the list, or the form for a new repo or one being edited. */
type View = { kind: "list" } | { kind: "form"; repo: Repo | null }

/** A repo's worktree dialog open over the repos, if any. */
type WorktreeView = { kind: "new" | "list"; repo: Repo } | null

/** What the last action from a repo's menu came to, shown over the list. */
type Notice = { text: string; failed: boolean } | null

/** Lists the user's repos and adds, edits, pins and deletes them. */
export function ReposDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [view, setView] = useState<View>({ kind: "list" })
  const [worktreeView, setWorktreeView] = useState<WorktreeView>(null)
  const [deleting, setDeleting] = useState<Repo | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const actions = useRepoActions()
  const [query, setQuery] = useState("")
  const repos = useRepos()
  const folder = useAppSettings()?.reposFolder ?? null
  // Only looked up while the dialog is open.
  const found = useFoundRepos(repos, open === "repos" ? folder : null)
  const matches = searchRepos(repos, found, query)

  const report = (repo: Repo, done: string, result: CallResult<void>) =>
    setNotice(
      result.ok
        ? { text: `${repo.slug}: ${done}`, failed: false }
        : { text: `${repo.slug}: ${result.message}`, failed: true }
    )

  const title =
    view.kind === "list" ? "Repos" : view.repo ? view.repo.slug : "Add repo"

  return (
    <Dialog
      open={open === "repos"}
      onOpenChange={(next) => {
        setOpen(next ? "repos" : null)

        if (!next) {
          setView({ kind: "list" })
          setQuery("")
          setNotice(null)
        }
      }}
    >
      <DialogContent size="full">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            The code repositories Simplcode knows about.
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
              onEdit={(repo) => setView({ kind: "form", repo })}
              onAdd={() => setView({ kind: "form", repo: null })}
              onNewWorktree={(repo) => setWorktreeView({ kind: "new", repo })}
              onShowWorktrees={(repo) =>
                setWorktreeView({ kind: "list", repo })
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
            {view.repo ? (
              <RepoForm
                key={view.repo.id}
                repo={view.repo}
                added={null}
                repos={repos}
                onDone={() => setView({ kind: "list" })}
              />
            ) : (
              <AddRepo repos={repos} onDone={() => setView({ kind: "list" })} />
            )}
          </div>
        )}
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

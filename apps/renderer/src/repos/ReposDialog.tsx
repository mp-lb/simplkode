import type { Repo } from "@mp-lb/simplcode-app"
import { useAtom } from "jotai"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { useAppSettings } from "../appSettings/useAppSettings"
import { FoundRepoList } from "./FoundRepoList"
import { RepoForm } from "./RepoForm"
import { RepoList } from "./RepoList"
import { RepoSearch } from "./RepoSearch"
import { searchRepos } from "./searchRepos"
import { useFoundRepos } from "./useFoundRepos"
import { useRepos } from "./useRepos"
import { NewWorktreeDialog } from "./worktrees/NewWorktreeDialog"
import { WorktreesDialog } from "./worktrees/WorktreesDialog"

/** What the dialog shows: the list, or the form for a new repo or one being edited. */
type View = { kind: "list" } | { kind: "form"; repo: Repo | null }

/** A repo's worktree dialog open over the repos, if any. */
type WorktreeView = { kind: "new" | "list"; repo: Repo } | null

/** Lists the user's repos and adds, edits and deletes them. */
export function ReposDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [view, setView] = useState<View>({ kind: "list" })
  const [worktreeView, setWorktreeView] = useState<WorktreeView>(null)
  const [query, setQuery] = useState("")
  const repos = useRepos()
  const folder = useAppSettings()?.reposFolder ?? null
  // Only looked up while the dialog is open.
  const found = useFoundRepos(repos, open === "repos" ? folder : null)
  const matches = searchRepos(repos, found, query)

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
            <RepoList
              repos={matches.repos}
              searching={query.trim() !== ""}
              onEdit={(repo) => setView({ kind: "form", repo })}
              onAdd={() => setView({ kind: "form", repo: null })}
              onNewWorktree={(repo) => setWorktreeView({ kind: "new", repo })}
              onShowWorktrees={(repo) =>
                setWorktreeView({ kind: "list", repo })
              }
            />
            <FoundRepoList
              found={matches.found}
              onChangeFolder={() => setOpen("settings")}
            />
          </>
        ) : (
          <div className="w-full max-w-md">
            <RepoForm
              key={view.repo?.id ?? "new"}
              repo={view.repo}
              repos={repos}
              onDone={() => setView({ kind: "list" })}
            />
          </div>
        )}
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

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
import { NoReposFolderHint } from "./NoReposFolderHint"
import { RepoForm } from "./RepoForm"
import { RepoList } from "./RepoList"
import { useRepos } from "./useRepos"

/** What the dialog shows: the list, or the form for a new repo or one being edited. */
type View = { kind: "list" } | { kind: "form"; repo: Repo | null }

/** Lists the user's repos and adds, edits and deletes them. */
export function ReposDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [view, setView] = useState<View>({ kind: "list" })
  const repos = useRepos()

  const title =
    view.kind === "list" ? "Repos" : view.repo ? view.repo.slug : "Add repo"

  return (
    <Dialog
      open={open === "repos"}
      onOpenChange={(next) => {
        setOpen(next ? "repos" : null)
        if (!next) setView({ kind: "list" })
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            The code repositories Simplcode knows about.
          </DialogDescription>
        </DialogHeader>
        <NoReposFolderHint />
        {view.kind === "list" ? (
          <RepoList
            repos={repos}
            onEdit={(repo) => setView({ kind: "form", repo })}
            onAdd={() => setView({ kind: "form", repo: null })}
          />
        ) : (
          <RepoForm
            key={view.repo?.id ?? "new"}
            repo={view.repo}
            repos={repos}
            onDone={() => setView({ kind: "list" })}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

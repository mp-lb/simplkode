import { useAtom } from "jotai"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useRepos } from "../repos/useRepos"
import { gitDialogAtom } from "./gitDialogAtom"
import type { GitScope } from "./GitScope"
import { GitPanel } from "./GitPanel"

/**
 * The git dialog, which the palette opens on the open chat's repos or every
 * repo, and a repo's menu on just that repo.
 */
export function GitDialog() {
  const [scope, setScope] = useAtom(gitDialogAtom)
  // Kept through the closing animation, after the atom has cleared.
  const [shown, setShown] = useState(scope)
  if (scope && scope !== shown) setShown(scope)

  return (
    <Dialog
      open={scope !== null}
      onOpenChange={(open) => {
        if (!open) setScope(null)
      }}
    >
      <DialogContent size="md">
        {shown ? (
          <>
            <DialogHeader>
              <DialogTitle>Git</DialogTitle>
              <DialogDescription>
                <ScopeDescription scope={shown} />
              </DialogDescription>
            </DialogHeader>
            <GitPanel scope={shown} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ScopeDescription({ scope }: { scope: GitScope }) {
  const repos = useRepos()
  if (scope._tag === "chat") return "This chat's repos"
  if (scope._tag === "all") return "All repos"
  return repos.find((repo) => repo.id === scope.repoId)?.slug ?? "Repo"
}

import { useAtom } from "jotai"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { gitWorkflowAtom } from "./gitWorkflowAtom"
import { GitWorkflowBody } from "./GitWorkflowBody"
import type { GitWorkflow } from "./GitWorkflow"

const titles: Record<GitWorkflow["action"], string> = {
  status: "Git status",
  sync: "Git sync",
  commit: "Git commit",
}

/** The dialog the palette's git commands run in. */
export function GitWorkflowDialog() {
  const [workflow, setWorkflow] = useAtom(gitWorkflowAtom)
  // Kept through the closing animation, after the atom has cleared.
  const [shown, setShown] = useState(workflow)
  if (workflow && workflow !== shown) setShown(workflow)

  const close = () => setWorkflow(null)

  return (
    <Dialog
      open={workflow !== null}
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent size="md">
        {shown ? (
          <>
            <DialogHeader>
              <DialogTitle>{titles[shown.action]}</DialogTitle>
              <DialogDescription>
                {shown.scope._tag === "chat"
                  ? "This chat's repos"
                  : "All repos"}
              </DialogDescription>
            </DialogHeader>
            <GitWorkflowBody workflow={shown} onClose={close} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

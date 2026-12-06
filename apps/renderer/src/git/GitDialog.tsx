import { useAtom } from "jotai"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { gitDialogAtom } from "./gitDialogAtom"
import { GitPanel } from "./GitPanel"

/** The git dialog the palette opens, on the open chat's repos or every repo. */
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
                {shown._tag === "chat" ? "This chat's repos" : "All repos"}
              </DialogDescription>
            </DialogHeader>
            <GitPanel scope={shown} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

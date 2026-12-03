import { useAtom } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { DeleteAllReposAction } from "./DeleteAllReposAction"
import { RemoteAddressesAction } from "./RemoteAddressesAction"

/** Tools for testing the app, such as resetting state to try the setup wizard again. */
export function DebugDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)

  return (
    <Dialog
      open={open === "debug"}
      onOpenChange={(next) => setOpen(next ? "debug" : null)}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Debug</DialogTitle>
          <DialogDescription>
            Tools for testing. They change real data.
          </DialogDescription>
        </DialogHeader>
        <div className="divide-y">
          <DeleteAllReposAction />
          <RemoteAddressesAction />
        </div>
      </DialogContent>
    </Dialog>
  )
}

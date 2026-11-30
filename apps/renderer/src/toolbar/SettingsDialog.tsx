import { useAtom } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "./openDialogAtom"

/** Where settings will live; nothing to set yet. */
export function SettingsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)

  return (
    <Dialog
      open={open === "settings"}
      onOpenChange={(next) => setOpen(next ? "settings" : null)}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Nothing to set yet.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )
}

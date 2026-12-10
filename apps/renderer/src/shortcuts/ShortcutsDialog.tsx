import { useAtom, useAtomValue } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { ShortcutList } from "./ShortcutList"
import { shortcutSchemeAtom } from "./shortcutSchemeAtom"
import { shortcutSchemes } from "./shortcutSchemes"

/** Lists the keyboard shortcuts in the scheme that's on, grouped by where they work. */
export function ShortcutsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const scheme = useAtomValue(shortcutSchemeAtom)

  return (
    <Dialog
      open={open === "shortcuts"}
      onOpenChange={(next) => setOpen(next ? "shortcuts" : null)}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            {shortcutSchemes[scheme].label} shortcuts. Change them in settings.
          </DialogDescription>
        </DialogHeader>
        <ShortcutList scheme={scheme} />
      </DialogContent>
    </Dialog>
  )
}

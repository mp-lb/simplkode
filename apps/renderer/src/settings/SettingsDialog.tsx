import { useAtom } from "jotai"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { SettingsPanel } from "./SettingsPanel"

/** App settings, one section at a time, picked from a sidebar. */
export function SettingsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)

  return (
    <Dialog
      open={open === "settings"}
      onOpenChange={(next) => setOpen(next ? "settings" : null)}
    >
      <DialogContent
        size="md"
        className="flex h-[min(32rem,calc(100vh-4rem))] gap-0 overflow-hidden p-0"
      >
        <SettingsPanel />
      </DialogContent>
    </Dialog>
  )
}

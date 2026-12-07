import { useAtom } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { SettingsNav } from "./SettingsNav"
import { settingsSectionAtom } from "./settingsSectionAtom"
import { settingsSections } from "./settingsSections"

/** App settings, one section at a time, picked from a sidebar. */
export function SettingsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [sectionId, setSectionId] = useAtom(settingsSectionAtom)

  // Falls back to the first if the saved one no longer exists.
  const section =
    settingsSections.find((s) => s.id === sectionId) ?? settingsSections[0]

  return (
    <Dialog
      open={open === "settings"}
      onOpenChange={(next) => setOpen(next ? "settings" : null)}
    >
      <DialogContent
        size="md"
        className="flex h-[min(32rem,calc(100vh-4rem))] gap-0 overflow-hidden p-0"
      >
        <SettingsNav
          sections={settingsSections}
          value={sectionId}
          onChange={setSectionId}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto p-6">
          <DialogTitle className="text-sm font-medium">
            {section.label}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {section.label} settings
          </DialogDescription>
          <div className="mt-2">
            <section.Content />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

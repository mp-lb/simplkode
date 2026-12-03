import { useAtom } from "jotai"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { SettingsNav } from "./SettingsNav"
import { type SettingsSectionId, settingsSections } from "./settingsSections"
import { useSettingsSections } from "./useSettingsSections"

/** App settings, one section at a time, picked from a sidebar. */
export function SettingsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [sectionId, setSectionId] = useState<SettingsSectionId>("appearance")

  const sections = useSettingsSections()

  // Falls back to the first, which is always shown, if the picked one is hidden.
  const section =
    sections.find((s) => s.id === sectionId) ?? settingsSections[0]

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
          sections={sections}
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

import { useAtom } from "jotai"
import { useEffect, useState } from "react"
import { DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { SettingsNav } from "./SettingsNav"
import { settingsSections } from "./settingsSections"
import { settingsStartSectionAtom } from "./settingsStartSectionAtom"

/**
 * The settings dialog's contents. Mounted each time the dialog opens, so it
 * starts at the first section unless a link asked for another.
 */
export function SettingsPanel() {
  const [startSection, setStartSection] = useAtom(settingsStartSectionAtom)

  const [sectionId, setSectionId] = useState(
    () => startSection ?? settingsSections[0].id
  )

  // The link's request is used up once the dialog has opened at it.
  useEffect(() => setStartSection(null), [setStartSection])

  const section =
    settingsSections.find((s) => s.id === sectionId) ?? settingsSections[0]

  return (
    <>
      <SettingsNav
        sections={settingsSections}
        value={section.id}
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
    </>
  )
}

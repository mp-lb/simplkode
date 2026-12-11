import { useSetAtom } from "jotai"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import type { SettingsSectionId } from "./settingsSections"
import { settingsStartSectionAtom } from "./settingsStartSectionAtom"

/** Opens the settings dialog at a section, as a link elsewhere in the app does. */
export function useOpenSettings() {
  const setOpen = useSetAtom(openDialogAtom)
  const setStartSection = useSetAtom(settingsStartSectionAtom)

  return (section: SettingsSectionId) => {
    setStartSection(section)
    setOpen("settings")
  }
}

import { useSetAtom } from "jotai"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import type { SettingsSectionId } from "./settingsSections"
import { settingsSectionAtom } from "./settingsSectionAtom"

/** Opens the settings dialog at a section, as a link elsewhere in the app does. */
export function useOpenSettings() {
  const setOpen = useSetAtom(openDialogAtom)
  const setSection = useSetAtom(settingsSectionAtom)

  return (section: SettingsSectionId) => {
    setSection(section)
    setOpen("settings")
  }
}

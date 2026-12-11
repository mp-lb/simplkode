import { atom } from "jotai"
import type { SettingsSectionId } from "./settingsSections"

/**
 * The section a link asked the settings dialog to open at, used once when it
 * opens. Without one it opens at the first section.
 */
export const settingsStartSectionAtom = atom<SettingsSectionId | null>(null)

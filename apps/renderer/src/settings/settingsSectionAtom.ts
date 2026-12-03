import { atom } from "jotai"
import type { SettingsSectionId } from "./settingsSections"

/** The section the settings dialog shows; kept between openings. */
export const settingsSectionAtom = atom<SettingsSectionId>("appearance")

import { FolderGit2, Settings2, Tags } from "lucide-react"
import { OrganizerSettings } from "../organizer/OrganizerSettings"
import { GeneralSettings } from "./GeneralSettings"
import { ReposSettings } from "./ReposSettings"

/** The settings dialog's sidebar, in order. */
export const settingsSections = [
  { id: "repos", label: "Repos", icon: FolderGit2, Content: ReposSettings },
  {
    id: "general",
    label: "General",
    icon: Settings2,
    Content: GeneralSettings,
  },
  {
    id: "preparation",
    label: "Preparation",
    icon: Tags,
    Content: OrganizerSettings,
  },
] as const

export type SettingsSectionId = (typeof settingsSections)[number]["id"]

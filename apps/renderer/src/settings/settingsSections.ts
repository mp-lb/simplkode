import {
  FolderGit2,
  Keyboard,
  MessageSquare,
  Palette,
  Tags,
} from "lucide-react"
import { OrganizerSettings } from "../organizer/OrganizerSettings"
import { AppearanceSettings } from "./AppearanceSettings"
import { ChatSettings } from "./ChatSettings"
import { KeyboardSettings } from "./KeyboardSettings"
import { ReposSettings } from "./ReposSettings"

/** The settings dialog's sidebar, in order. */
export const settingsSections = [
  {
    id: "appearance",
    label: "Appearance",
    icon: Palette,
    Content: AppearanceSettings,
  },
  { id: "chat", label: "Chat", icon: MessageSquare, Content: ChatSettings },
  {
    id: "keyboard",
    label: "Keyboard",
    icon: Keyboard,
    Content: KeyboardSettings,
  },
  {
    id: "organization",
    label: "Organization",
    icon: Tags,
    Content: OrganizerSettings,
  },
  { id: "repos", label: "Repos", icon: FolderGit2, Content: ReposSettings },
] as const

export type SettingsSectionId = (typeof settingsSections)[number]["id"]

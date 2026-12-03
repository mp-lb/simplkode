import {
  FolderGit2,
  Keyboard,
  MessageSquare,
  Palette,
  Smartphone,
  Tags,
} from "lucide-react"
import { OrganizerSettings } from "../organizer/OrganizerSettings"
import { RemoteSettings } from "../remote/RemoteSettings"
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
  // Shown only once remote control's addresses are set (useSettingsSections).
  {
    id: "remote",
    label: "Remote control",
    icon: Smartphone,
    Content: RemoteSettings,
  },
] as const

export type SettingsSectionId = (typeof settingsSections)[number]["id"]

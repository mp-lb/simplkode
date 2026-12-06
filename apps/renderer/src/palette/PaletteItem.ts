import type { LucideIcon } from "lucide-react"
import type { ShortcutBinding } from "../shortcuts/shortcuts"

/** One row of the command palette: a command to run, or a chat to open. */
export type PaletteItem = {
  readonly id: string
  readonly title: string
  /** Other text it's found by, such as a chat's tags; titles always rank higher. */
  readonly keywords: ReadonlyArray<string>
  readonly Icon: LucideIcon
  /**
   * Commands list before chats and drafts, and are all that shows before a
   * search. Drafts are styled apart from chats.
   */
  readonly source: "command" | "chat" | "draft"
  /** The heading it's listed under. */
  readonly group: string
  readonly subtitle: string | null
  /** Its keys in the scheme that's on, or null when it has none there. */
  readonly binding: ShortcutBinding | null
  readonly run: () => void
}

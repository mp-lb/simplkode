import type { ShortcutBinding } from "../shortcuts/shortcuts"

/** One row of the command palette: a command to run, or a chat, draft or repo to open. */
export type PaletteItem = {
  readonly id: string
  readonly title: string
  /** Other text it's found by, such as a chat's tags; titles always rank higher. */
  readonly keywords: ReadonlyArray<string>
  /**
   * What kind of thing it is, which its icon shows. Commands are all that
   * shows before a search.
   */
  readonly source: "command" | "chat" | "draft" | "repo"
  readonly subtitle: string | null
  /** Its keys in the scheme that's on, or null when it has none there. */
  readonly binding: ShortcutBinding | null
  readonly run: () => void
}

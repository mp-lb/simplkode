import type { ChatImportSource } from "@mp-lb/simplkode-app"

/** What the import dialog says about each app chats can be imported from. */
export const importSources: Record<
  ChatImportSource,
  {
    readonly dialog: "importT3" | "importClaude"
    readonly name: string
    readonly empty: string
    readonly working: string
  }
> = {
  t3: {
    dialog: "importT3",
    name: "T3 Code",
    empty: "No T3 Code chats with a Claude conversation were found.",
    working: "Still working in T3",
  },
  claude: {
    dialog: "importClaude",
    name: "Claude Code",
    empty: "No Claude Code conversations were found.",
    working: "Changed in the last few minutes",
  },
}

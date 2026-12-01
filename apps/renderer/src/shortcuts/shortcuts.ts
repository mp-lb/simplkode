/**
 * How the shortcuts dialog groups a shortcut. Every shortcut works anywhere,
 * even while typing: each takes a modifier, so plain keys always type.
 */
export type ShortcutArea = "app" | "chats"

type Shortcut = {
  /** react-hotkeys-hook keys; `mod` is ⌘ on macOS and Ctrl elsewhere, `,` separates alternatives. */
  readonly keys: string
  /** How the shortcuts dialog shows the keys, when not `keys` itself. */
  readonly shownKeys?: string
  readonly description: string
  readonly area: ShortcutArea
}

/** Every keyboard shortcut, so the shortcuts dialog and the handlers agree. */
export const shortcuts = {
  newChat: { keys: "mod+n", description: "New chat", area: "app" },
  showShortcuts: {
    keys: "mod+slash",
    description: "Show keyboard shortcuts",
    area: "app",
  },
  openRepos: { keys: "mod+g", description: "Open repos", area: "app" },
  openSettings: {
    keys: "mod+comma",
    description: "Open settings",
    area: "app",
  },
  nextChat: { keys: "mod+j", description: "Next chat", area: "chats" },
  previousChat: { keys: "mod+k", description: "Previous chat", area: "chats" },
  nextSection: {
    keys: "mod+shift+j",
    description: "Next section",
    area: "chats",
  },
  previousSection: {
    keys: "mod+shift+k",
    description: "Previous section",
    area: "chats",
  },
  // Not mod+a, which selects all in the message box.
  archiveChat: {
    keys: "mod+e",
    description: "Archive or unarchive the chat",
    area: "chats",
  },
  pinChat: {
    keys: "mod+p",
    description: "Pin or unpin the chat",
    area: "chats",
  },
  // Ctrl on every platform: ⌘M minimises the window on macOS.
  cycleTagFilter: {
    keys: "ctrl+m",
    description: "Filter by the next tag",
    area: "chats",
  },
  cycleTagFilterBack: {
    keys: "ctrl+shift+m",
    description: "Filter by the previous tag",
    area: "chats",
  },
  filterByTagNumber: {
    keys: "mod+1,mod+2,mod+3,mod+4,mod+5",
    shownKeys: "mod+1–5",
    description: "Filter by one of the first five tags",
    area: "chats",
  },
  clearFilters: {
    keys: "mod+u",
    description: "Clear the filters",
    area: "chats",
  },
  searchChats: {
    keys: "mod+f",
    description: "Search chats",
    area: "chats",
  },
  renameChat: {
    keys: "mod+r",
    description: "Rename the chat",
    area: "chats",
  },
  notesChat: {
    keys: "mod+i",
    description: "Edit the chat's notes",
    area: "chats",
  },
  tagChat: {
    keys: "mod+t",
    description: "Edit the chat's tags",
    area: "chats",
  },
} satisfies Record<string, Shortcut>

export type ShortcutId = keyof typeof shortcuts

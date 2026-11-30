/** Where a shortcut works: anywhere in the window, or while an area has focus. */
export type ShortcutArea = "anywhere" | "sidebar" | "chat"

type Shortcut = {
  /** react-hotkeys-hook keys; `mod` is ⌘ on macOS and Ctrl elsewhere, `,` separates alternatives. */
  readonly keys: string
  readonly description: string
  readonly area: ShortcutArea
}

/** Every keyboard shortcut, so the shortcuts dialog and the handlers agree. */
export const shortcuts = {
  focusSidebar: {
    keys: "mod+1",
    description: "Focus the sidebar",
    area: "anywhere",
  },
  focusChat: { keys: "mod+2", description: "Focus the chat", area: "anywhere" },
  newChat: { keys: "mod+n", description: "New chat", area: "anywhere" },
  showShortcuts: {
    keys: "mod+slash",
    description: "Show keyboard shortcuts",
    area: "anywhere",
  },
  openSettings: {
    keys: "mod+comma",
    description: "Open settings",
    area: "anywhere",
  },
  nextChat: { keys: "j,down", description: "Next chat", area: "sidebar" },
  previousChat: {
    keys: "k,up",
    description: "Previous chat",
    area: "sidebar",
  },
  nextSection: { keys: "tab", description: "Next section", area: "sidebar" },
  previousSection: {
    keys: "shift+tab",
    description: "Previous section",
    area: "sidebar",
  },
  archiveChat: {
    keys: "a",
    description: "Archive the chat (Enter confirms), or unarchive it",
    area: "sidebar",
  },
  pinChat: {
    keys: "p",
    description: "Pin or unpin the chat",
    area: "sidebar",
  },
  tagChat: {
    keys: "t",
    description: "Edit the chat's tags",
    area: "sidebar",
  },
  openChat: {
    keys: "enter,l",
    description: "Go to the chat",
    area: "sidebar",
  },
  backToSidebar: {
    keys: "escape",
    description: "Back to the sidebar",
    area: "chat",
  },
} satisfies Record<string, Shortcut>

export type ShortcutId = keyof typeof shortcuts

import type { ShortcutScheme } from "./shortcutSchemes"

/** How the shortcuts dialog groups a shortcut. */
export type ShortcutArea = "app" | "chats"

/** A shortcut's keys in one scheme. */
export type ShortcutBinding = {
  /** react-hotkeys-hook keys; `mod` is ⌘ on macOS and Ctrl elsewhere, `,` separates alternatives. */
  readonly keys: string
  /** How the shortcuts dialog shows the keys, when not `keys` itself. */
  readonly shownKeys?: string
}

type Shortcut = {
  readonly description: string
  readonly area: ShortcutArea
  /**
   * The shortcut's keys in each scheme. A scheme without one doesn't have
   * the shortcut. Pro has them all.
   */
  readonly bindings: { readonly pro: ShortcutBinding } & Partial<
    Record<ShortcutScheme, ShortcutBinding>
  >
  /**
   * Whether it also works while typing. Shortcuts with a modifier (or on a
   * key that types nothing, like F2) do; a shortcut on a key that types
   * must say false.
   */
  readonly whileTyping?: false
  /** Left out of the command palette, as it needs its keys, is the palette, or the palette has it another way. */
  readonly inPalette?: false
}

/** Every keyboard shortcut, so the shortcuts dialog and the handlers agree. */
export const shortcuts = {
  newChat: {
    description: "New chat",
    area: "app",
    bindings: { pro: { keys: "mod+n" }, simple: { keys: "mod+n" } },
  },
  newQuickChat: {
    description: "New quick chat",
    area: "app",
    bindings: {
      pro: { keys: "mod+shift+n" },
      simple: { keys: "mod+shift+n" },
    },
  },
  commandPalette: {
    description: "Search commands and chats",
    area: "app",
    // ⌘P as in VS Code and Cursor; ⌘F for "find".
    bindings: {
      pro: { keys: "mod+p,mod+f" },
      simple: { keys: "mod+p,mod+f" },
    },
    inPalette: false,
  },
  showShortcuts: {
    description: "Show keyboard shortcuts",
    area: "app",
    bindings: { pro: { keys: "mod+slash" }, simple: { keys: "mod+slash" } },
  },
  // In a text field, only until the user types there (useUndoShortcuts).
  undo: {
    description: "Undo",
    area: "app",
    bindings: { pro: { keys: "mod+z" }, simple: { keys: "mod+z" } },
  },
  redo: {
    description: "Redo",
    area: "app",
    bindings: { pro: { keys: "mod+shift+z" }, simple: { keys: "mod+shift+z" } },
  },
  openRepos: {
    description: "Open repos",
    area: "app",
    bindings: { pro: { keys: "mod+g" } },
  },
  openIntegrations: {
    description: "Open integrations",
    area: "app",
    bindings: { pro: { keys: "mod+shift+comma" } },
  },
  openSettings: {
    description: "Open settings",
    area: "app",
    bindings: { pro: { keys: "mod+comma" }, simple: { keys: "mod+comma" } },
  },
  toggleSidebar: {
    description: "Show or hide the sidebar",
    area: "app",
    bindings: { pro: { keys: "mod+b" }, simple: { keys: "mod+b" } },
  },
  openGit: {
    description: "Open git for the chat's repos, or all repos",
    area: "app",
    bindings: { pro: { keys: "mod+shift+g" } },
    // The palette has its own git commands, which show these keys.
    inPalette: false,
  },
  stopAgent: {
    description: "Stop the agent",
    area: "chats",
    // ⌘. is the classic macOS "cancel"; Esc is too easy to hit closing menus.
    bindings: { pro: { keys: "mod+period" }, simple: { keys: "mod+period" } },
  },
  // ⌥↑ and ⌥↓ as in Slack and Discord, for those who don't know Vim.
  nextChat: {
    description: "Next chat",
    area: "chats",
    bindings: {
      pro: { keys: "mod+j,alt+down" },
      simple: { keys: "alt+down" },
    },
  },
  previousChat: {
    description: "Previous chat",
    area: "chats",
    bindings: {
      pro: { keys: "mod+k,alt+up" },
      simple: { keys: "alt+up" },
    },
  },
  firstChat: {
    description: "First chat",
    area: "chats",
    bindings: { pro: { keys: "mod+bracketleft" } },
  },
  lastChat: {
    description: "Last chat",
    area: "chats",
    bindings: { pro: { keys: "mod+bracketright" } },
  },
  nextAttention: {
    description: "Next chat needing attention",
    area: "chats",
    bindings: { pro: { keys: "mod+y" }, simple: { keys: "mod+y" } },
  },
  nextSection: {
    description: "Next section",
    area: "chats",
    bindings: { pro: { keys: "mod+shift+j" } },
  },
  previousSection: {
    description: "Previous section",
    area: "chats",
    bindings: { pro: { keys: "mod+shift+k" } },
  },
  toggleSection: {
    description: "Collapse or expand the chat's section",
    area: "chats",
    bindings: { pro: { keys: "mod+l" } },
  },
  // Not mod+a, which selects all in the message box.
  archiveChat: {
    description: "Archive or unarchive the chat, or delete the draft",
    area: "chats",
    bindings: { pro: { keys: "mod+e" }, simple: { keys: "mod+e" } },
  },
  pinChat: {
    description: "Pin or unpin the chat",
    area: "chats",
    // ⌘P is search.
    bindings: { pro: { keys: "mod+shift+p" } },
  },
  duplicateChat: {
    description:
      "Duplicate the chat: a new chat with its repos, tags and worktrees",
    area: "chats",
    bindings: { pro: { keys: "mod+d" } },
  },
  snoozeChat: {
    description: "Snooze the chat, or wake it",
    area: "chats",
    // Archive for now, beside ⌘E. Not ⌘S, which people press out of habit.
    bindings: {
      pro: { keys: "mod+shift+e" },
      simple: { keys: "mod+shift+e" },
    },
  },
  filterByTag: {
    description: "Filter by tag",
    area: "chats",
    bindings: { pro: { keys: "mod+shift+f" } },
  },
  filterByTagNumber: {
    description: "Filter by one of the first nine tags",
    area: "chats",
    bindings: {
      pro: {
        keys: "mod+1,mod+2,mod+3,mod+4,mod+5,mod+6,mod+7,mod+8,mod+9",
        shownKeys: "mod+1–9",
      },
    },
    inPalette: false,
  },
  clearFilters: {
    description: "Clear the filters",
    area: "chats",
    bindings: { pro: { keys: "mod+u" } },
  },
  renameChat: {
    description: "Rename the chat",
    area: "chats",
    // Not ⌘R: macOS's default menu reloads the window on it.
    bindings: { pro: { keys: "f2" } },
  },
  notesChat: {
    description: "Edit the chat's notes",
    area: "chats",
    bindings: { pro: { keys: "mod+i" } },
  },
  tagChat: {
    description: "Edit the chat's tags",
    area: "chats",
    bindings: { pro: { keys: "mod+t" } },
  },
} satisfies Record<string, Shortcut>

export type ShortcutId = keyof typeof shortcuts

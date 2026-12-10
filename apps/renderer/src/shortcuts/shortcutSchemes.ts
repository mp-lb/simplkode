/** The sets of keyboard shortcuts to pick from. */
export const shortcutSchemes = {
  pro: {
    label: "Pro",
    description:
      "Drive everything from the keyboard, Vim style: J and K move between chats, and there are keys to archive, pin, tag and filter.",
  },
  chill: {
    label: "Chill",
    description:
      "A few keys that are easy to remember: a new chat, search, moving between chats, archive, snooze and stop. Everything else is a click away.",
  },
} as const

export type ShortcutScheme = keyof typeof shortcutSchemes

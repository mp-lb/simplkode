/** The sets of keyboard shortcuts to pick from. */
export const shortcutSchemes = {
  pro: {
    label: "Pro",
    description:
      "Drive everything from the keyboard, Vim style: J and K move between chats, and there are keys to archive, pin, tag and filter.",
  },
  simple: {
    label: "Simple",
    description:
      "The essentials: a new chat, search, jumping between chats, archive, snooze and stop. Everything else is a click away.",
  },
} as const

export type ShortcutScheme = keyof typeof shortcutSchemes

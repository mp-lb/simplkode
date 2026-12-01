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
      "Just the basics, like a new chat, search and settings. Everything else is a click away.",
  },
} as const

export type ShortcutScheme = keyof typeof shortcutSchemes

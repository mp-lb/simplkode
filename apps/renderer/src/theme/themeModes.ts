/** Light, dark, or follow the system. */
export const themeModes = ["auto", "light", "dark"] as const

export type ThemeMode = (typeof themeModes)[number]

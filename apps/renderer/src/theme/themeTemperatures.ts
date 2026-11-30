/** How the greys are tinted: cool blue, warm stone, or neutral. */
export const themeTemperatures = ["cool", "warm", "noir"] as const

export type ThemeTemperature = (typeof themeTemperatures)[number]

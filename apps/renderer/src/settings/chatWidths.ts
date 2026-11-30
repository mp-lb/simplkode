/** How wide the chat column can get; `className` caps its width. */
export const chatWidths = {
  narrow: { label: "Narrow", className: "max-w-3xl" },
  wide: { label: "Wide", className: "max-w-5xl" },
} as const

export type ChatWidth = keyof typeof chatWidths

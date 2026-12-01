/** The feeds a session can show, and how the overflow menu names them. */
export const feedViews = {
  mvp: { label: "MVP", debug: false },
  t3like: { label: "T3-like", debug: false },
  raw: { label: "Raw", debug: true },
  processed: { label: "Processed", debug: true },
} as const

export type FeedView = keyof typeof feedViews

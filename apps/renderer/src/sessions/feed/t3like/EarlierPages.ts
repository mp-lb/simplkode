/** How many earlier history pages the feed asks for, and a way to ask for one more. */
export type EarlierPages = {
  readonly pages: number
  readonly loadEarlier: () => void
}

import { shallow } from "zustand/vanilla/shallow"
import type { FeedRunState } from "./FeedRunState"

/** Whether two run states say the same, comparing summaries by their fields. */
export function sameFeedRunState(a: FeedRunState, b: FeedRunState): boolean {
  return (Object.keys(a) as Array<keyof FeedRunState>).every((key) =>
    shallow(a[key], b[key])
  )
}

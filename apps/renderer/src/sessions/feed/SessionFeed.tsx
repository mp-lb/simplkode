import { useAtomValue } from "jotai"
import { FeedProcessed } from "./debug/FeedProcessed"
import { FeedRaw } from "./debug/FeedRaw"
import type { FeedProps } from "./FeedProps"
import { feedViewAtom } from "./feedViewAtom"
import { SessionFeedMVP } from "./mvp/SessionFeedMVP"
import { SessionFeedT3Like } from "./t3like/SessionFeedT3Like"

/** A session's feed: whichever one the overflow menu picked. */
export function SessionFeed(props: FeedProps) {
  switch (useAtomValue(feedViewAtom)) {
    case "mvp":
      return <SessionFeedMVP {...props} />
    case "t3like":
      return <SessionFeedT3Like {...props} />
    case "raw":
      return <FeedRaw {...props} />
    case "processed":
      return <FeedProcessed {...props} />
  }
}

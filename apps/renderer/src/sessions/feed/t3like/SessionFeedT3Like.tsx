import type { FeedState } from "@mp-lb/simplcode-sessions"
import { SessionId } from "@mp-lb/simplcode-sessions"
import type { FeedProps } from "../FeedProps"
import {
  MessagesTimeline,
  type MessagesTimelineHistoryControls,
} from "./components/chat/MessagesTimeline"
import { quoteReply } from "./timeline/quoteReply"
import { useAnswerSecret } from "./timeline/useAnswerSecret"
import { useFeedTimeline } from "./timeline/useFeedTimeline"
import { useResolvedTheme } from "./timeline/useResolvedTheme"
import { useEarlierPages } from "./useEarlierPages"
import { useFeedWindow } from "./useFeedWindow"

/**
 * The feed ported from T3 Code: T3's timeline rows, built from the feed
 * state, rendered by T3's row components in a plain list inside the session
 * view's scroll container. It starts with the most recent history; "Load
 * earlier turns" reads the feed again with another page of older history.
 */
export function SessionFeedT3Like(props: FeedProps) {
  const sessionId = props.transcript.session.id
  const earlier = useEarlierPages(sessionId)
  const shown = useFeedWindow(sessionId, earlier.pages)
  if (shown === null) return null
  return (
    <FeedRows
      {...props}
      feed={shown.feed}
      historyControls={{
        hasMoreHistory: shown.feed.hasMoreHistory,
        loading: shown.earlierPages < earlier.pages,
        onLoadEarlier: earlier.loadEarlier,
      }}
    />
  )
}

function FeedRows({
  transcript,
  composer,
  onOpenSession,
  feed,
  historyControls,
}: FeedProps & {
  feed: FeedState
  historyControls: MessagesTimelineHistoryControls
}) {
  const sessionId = transcript.session.id
  const timeline = useFeedTimeline(sessionId, feed, transcript.requests)
  const resolvedTheme = useResolvedTheme()
  const answerSecret = useAnswerSecret(sessionId)
  const { runState, disclosures } = timeline
  const cwd = feed.thread.cwd ?? undefined

  return (
    <MessagesTimeline
      rows={timeline.rows}
      pendingApprovals={timeline.pendingApprovals}
      isWorking={runState.isWorking}
      latestRunId={runState.latestRun?.runId ?? null}
      providerStartingLabel={runState.providerStartingLabel}
      providerStarting={runState.providerStarting ?? null}
      historyControls={historyControls}
      shared={{
        onReplyToResponse: (text) => {
          composer.insertText(quoteReply(text))
          composer.focus()
        },
        timestampFormat: "locale",
        routeThreadKey: sessionId,
        threadId: feed.thread.id,
        markdownCwd: cwd,
        resolvedTheme,
        workspaceRoot: cwd,
        subagents: timeline.subagents,
        onOpenThread: (threadId) => onOpenSession(SessionId.make(threadId)),
        onAnswerSecret: answerSecret,
        onToggleTurnFold: disclosures.onToggleTurnFold,
        onToggleAttemptFold: disclosures.onToggleAttemptFold,
        onToggleWorkGroup: (groupId) => disclosures.onToggleWorkGroup(groupId),
      }}
    />
  )
}

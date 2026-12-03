import type { FeedState } from "@mp-lb/simplcode-sessions"
import { SessionId } from "@mp-lb/simplcode-sessions"
import type { FeedProps } from "../FeedProps"
import { MessagesTimeline } from "./components/chat/MessagesTimeline"
import { quoteReply } from "./timeline/quoteReply"
import { useAnswerSecret } from "./timeline/useAnswerSecret"
import { useFeedTimeline } from "./timeline/useFeedTimeline"
import { useResolvedTheme } from "./timeline/useResolvedTheme"
import { useFeedState } from "./useFeedState"

/**
 * The feed ported from T3 Code: T3's timeline rows, built from the feed
 * state, rendered by T3's row components in a plain list inside the session
 * view's scroll container.
 */
export function SessionFeedT3Like(props: FeedProps) {
  const feed = useFeedState(props.transcript.session.id)
  if (feed === null) return null
  return <FeedRows {...props} feed={feed} />
}

function FeedRows({
  transcript,
  composer,
  onOpenSession,
  feed,
}: FeedProps & { feed: FeedState }) {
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

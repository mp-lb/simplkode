import type { FeedState } from "@mp-lb/simplkode-sessions"
import { SessionId } from "@mp-lb/simplkode-sessions"
import type { FeedProps } from "../FeedProps"
import {
  MessagesTimeline,
  type MessagesTimelineHistoryControls,
} from "./components/chat/MessagesTimeline"
import { quoteReply } from "./timeline/quoteReply"
import { RewindDialog } from "./timeline/RewindDialog"
import { useAnswerSecret } from "./timeline/useAnswerSecret"
import { useFeedTimeline } from "./timeline/useFeedTimeline"
import { useResolvedTheme } from "./timeline/useResolvedTheme"
import { useRewind } from "./timeline/useRewind"

/**
 * The feed ported from T3 Code: T3's timeline rows, built from the feed
 * state, rendered by T3's row components in a plain list inside the session
 * view's scroll container. It starts with the most recent history; "Load
 * earlier turns" reads the feed again with another page of older history.
 * "Edit from here" rewinds the chat and puts the message back in the composer.
 */
export function SessionFeedT3Like(props: FeedProps) {
  const { feedWindow, earlier } = props
  return (
    <FeedRows
      {...props}
      feed={feedWindow.feed}
      historyControls={{
        hasMoreHistory: feedWindow.feed.hasMoreHistory,
        loading: feedWindow.earlierPages < earlier.pages,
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
  const rewind = useRewind({
    sessionId,
    feed,
    rows: timeline.rows,
    composer,
  })
  const { runState, disclosures } = timeline
  const cwd = feed.thread.cwd ?? undefined

  return (
    <>
      <MessagesTimeline
        rows={timeline.rows}
        pendingApprovals={timeline.pendingApprovals}
        isWorking={runState.isWorking}
        latestRunId={runState.latestRun?.runId ?? null}
        providerStartingLabel={runState.providerStartingLabel}
        providerStarting={runState.providerStarting ?? null}
        isRevertingCheckpoint={rewind.rewinding}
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
          onRevertToTurnCount: rewind.ask,
          onToggleTurnFold: disclosures.onToggleTurnFold,
          onToggleAttemptFold: disclosures.onToggleAttemptFold,
          onToggleWorkGroup: (groupId) =>
            disclosures.onToggleWorkGroup(groupId),
        }}
      />
      <RewindDialog rewind={rewind} />
    </>
  )
}

import type { Transcript } from "@mp-lb/simplkode-sessions"
import { useAtomValue } from "jotai"
import { useRef, useState } from "react"
import { ChatFooter } from "../chat/ChatFooter"
import { CleanupJobPanel } from "../jobs/CleanupJobPanel"
import { useCleanupJob } from "../jobs/useCleanupJob"
import type { ComposerHandle } from "./composer/ComposerHandle"
import { SessionQueue } from "./composer/SessionQueue"
import { useComposerBridge } from "./composer/useComposerBridge"
import { NotesLayout } from "./notes/NotesLayout"
import { SessionSnoozeNote } from "./snooze/SessionSnoozeNote"
import { SessionActions } from "./SessionActions"
import { SessionOverflowMenu } from "./SessionOverflowMenu"
import { useMarkRead } from "./useMarkRead"
import { SessionComposer } from "./SessionComposer"
import { SessionTranscript } from "./SessionTranscript"
import { SessionLabels } from "./SessionLabels"
import { SessionLabelsButton } from "./SessionLabelsButton"
import { SessionHeading } from "./title/SessionHeading"
import { renameAtom } from "./title/renameAtom"
import { PendingRequestCard } from "./requests/PendingRequestCard"
import { NativeSubagentBar } from "./subagents/NativeSubagentBar"
import { useRespond } from "./useRespond"
import { SessionZapper } from "./zapper/SessionZapper"
import { SessionLockChips } from "../locks/SessionLockChips"
import { lockWaits } from "../locks/lockWaits"
import { useLocks } from "../locks/useLocks"
import { pendingWaits } from "./waiting/pendingWaits"
import { WaitingAlert } from "./waiting/WaitingAlert"
import type { EarlierPages } from "./feed/t3like/EarlierPages"
import type { FeedWindow } from "./feed/t3like/FeedWindow"
import type { SessionViewProps } from "./SessionViewProps"

type LoadedSessionViewProps = SessionViewProps & {
  transcript: Transcript
  feedWindow: FeedWindow
  earlier: EarlierPages
}

/**
 * A session, once loaded: its transcript, anything it waits on, and its
 * composer. A harness's own subagent takes no messages, so it gets a note
 * instead, and a chat being cleaned up gets its cleanup job.
 */
export function LoadedSessionView({
  id,
  transcript,
  feedWindow,
  earlier,
  openSessionId = null,
  onOpenSession,
  headerStart,
  headerEnd,
  stopShortcut = true,
}: LoadedSessionViewProps) {
  // While its worktrees are being removed, the chat is read-only.
  const cleanup = useCleanupJob(id)
  useMarkRead(id, transcript.session.lastReplyAt ?? null)
  const { respond, responding } = useRespond(id)
  const [error, setError] = useState<string | null>(null)
  const request = transcript.requests[0]
  const renaming = useAtomValue(renameAtom)
  // The feed changes the composer's draft only through this.
  const composerRef = useRef<ComposerHandle | null>(null)
  const composer = useComposerBridge(composerRef)
  const waitsForLocks = lockWaits(useLocks(), id)

  const history = transcript.entries.flatMap((entry) =>
    entry.type === "user" && entry.text !== "" ? [entry.text] : []
  )

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b">
        <div className="flex h-10 min-w-0 items-center gap-2 px-4">
          {headerStart}
          <div className="flex min-w-0 flex-1 items-center gap-1 [&>:first-child]:mr-1">
            <SessionHeading
              id={id}
              title={transcript.session.title ?? "Session"}
              renamable={transcript.session.parentId === null}
            />
            {/* On a phone the title needs the room: labels go behind a button. */}
            {transcript.session.parentId === null ? (
              <div className="hidden min-w-0 sm:contents">
                <SessionLabels id={id} />
              </div>
            ) : null}
            <SessionLockChips id={id} />
          </div>
          {/* Labels are for top-level sessions, not subagents. */}
          {transcript.session.parentId === null ? (
            <>
              <div className="contents sm:hidden">
                <SessionLabelsButton id={id} />
              </div>
              <SessionZapper id={id} />
              <SessionActions id={id} />
            </>
          ) : null}
          <SessionOverflowMenu id={id} />
          {headerEnd}
        </div>
        {transcript.session.parentId === null ? (
          <SessionSnoozeNote id={id} />
        ) : null}
      </header>
      <NotesLayout id={transcript.session.parentId === null ? id : null}>
        <SessionTranscript
          key={id}
          id={id}
          transcript={transcript}
          feedWindow={feedWindow}
          earlier={earlier}
          composer={composer}
          openSessionId={openSessionId}
          onOpenSession={onOpenSession}
        />
        <ChatFooter>
          {request ? (
            <PendingRequestCard
              request={request}
              responding={responding.has(request.id)}
              onRespond={(response) => {
                setError(null)
                void respond(request.id, response).then((result) => {
                  if (!result.ok) setError(result.message)
                })
              }}
            />
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <SessionQueue
            id={id}
            queue={transcript.queue}
            composer={composer}
            onError={setError}
          />
          {cleanup ? (
            <CleanupJobPanel id={id} job={cleanup} />
          ) : transcript.session.takesMessages ? (
            <SessionComposer
              ref={composerRef}
              session={transcript.session}
              history={history}
              onError={setError}
              // Opened to rename, the cursor stays in the title until that's done.
              autoFocus={!request && renaming !== id}
              stopShortcut={stopShortcut}
            />
          ) : (
            <NativeSubagentBar
              session={transcript.session}
              onError={setError}
            />
          )}
          {/* Under the input, so what pops up above it doesn't jostle it. */}
          <WaitingAlert
            waits={[
              ...waitsForLocks,
              ...(transcript.session.status === "background" ||
              (transcript.session.status === "waiting" && !request)
                ? pendingWaits(feedWindow.feed)
                : []),
            ]}
          />
        </ChatFooter>
      </NotesLayout>
    </div>
  )
}

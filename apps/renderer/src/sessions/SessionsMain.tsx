import type { ReactNode } from "react"
import { NewSessionView } from "./NewSessionView"
import { SessionWithSubagents } from "./subagents/SessionWithSubagents"
import type { SessionsScreenState } from "./SessionsScreenState"

/**
 * The open session (with its subagents), or a new chat or a draft of one.
 * Stacked, a subagent takes the session's place instead of opening beside it.
 * `headerStart` goes before the session's title, as a back button.
 */
export function SessionsMain({
  screen,
  stacked = false,
  headerStart,
}: {
  screen: SessionsScreenState
  stacked?: boolean
  headerStart?: ReactNode
}) {
  return screen.selectedId ? (
    <SessionWithSubagents
      key={screen.selectedId}
      id={screen.selectedId}
      trail={screen.trail}
      stacked={stacked}
      headerStart={headerStart}
      onOpen={screen.openSubagent}
      onBack={screen.backSubagent}
      onClose={screen.closeSubagents}
    />
  ) : (
    <NewSessionView
      key={screen.draft.key}
      draftId={screen.draft.id}
      onDraftCreated={screen.draftCreated}
      onStarted={screen.selectSession}
      onCleared={() => screen.selectSession(null)}
    />
  )
}

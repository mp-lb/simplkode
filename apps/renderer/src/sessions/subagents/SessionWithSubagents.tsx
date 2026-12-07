import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { ReactNode } from "react"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { SessionView } from "../SessionView"
import { SubagentPane } from "./SubagentPane"

type SessionWithSubagentsProps = {
  id: SessionId
  trail: ReadonlyArray<SessionId>
  onOpen: (from: number, id: SessionId) => void
  onBack: () => void
  onClose: () => void
  /** Opens the subagent in the session's place, for narrow screens. */
  stacked?: boolean
  /** Before the session's title, such as a back button. */
  headerStart?: ReactNode
}

/**
 * A session, with the subagent opened from its transcript in a side pane,
 * or stacked, in its place.
 */
export function SessionWithSubagents({
  id,
  trail,
  onOpen,
  onBack,
  onClose,
  stacked = false,
  headerStart,
}: SessionWithSubagentsProps) {
  if (stacked)
    return trail.length > 0 ? (
      <SubagentPane
        trail={trail}
        onOpen={onOpen}
        onBack={onBack}
        onClose={onClose}
      />
    ) : (
      <SessionView
        id={id}
        openSessionId={null}
        onOpenSession={(child) => onOpen(0, child)}
        headerStart={headerStart}
      />
    )

  return (
    <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
      <ResizablePanel id="session" className="min-w-0">
        <SessionView
          id={id}
          openSessionId={trail[0] ?? null}
          onOpenSession={(child) => onOpen(0, child)}
          headerStart={headerStart}
        />
      </ResizablePanel>
      {trail.length > 0 ? (
        <>
          <ResizableHandle aria-label="Resize subagent pane" />
          <ResizablePanel
            id="subagent"
            className="min-w-0"
            defaultSize="45%"
            minSize={320}
          >
            <SubagentPane
              trail={trail}
              onOpen={onOpen}
              onBack={onBack}
              onClose={onClose}
              stopShortcut={false}
            />
          </ResizablePanel>
        </>
      ) : null}
    </ResizablePanelGroup>
  )
}

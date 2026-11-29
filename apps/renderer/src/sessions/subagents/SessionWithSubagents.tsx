import type { SessionId } from "@mp-lb/simplcode-sessions"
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
}

/** A session, with the subagent opened from its transcript in a side pane. */
export function SessionWithSubagents({
  id,
  trail,
  onOpen,
  onBack,
  onClose,
}: SessionWithSubagentsProps) {
  return (
    <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
      <ResizablePanel id="session" className="min-w-0">
        <SessionView
          id={id}
          openSessionId={trail[0] ?? null}
          onOpenSession={(child) => onOpen(0, child)}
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
            />
          </ResizablePanel>
        </>
      ) : null}
    </ResizablePanelGroup>
  )
}

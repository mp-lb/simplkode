import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { GlobalShortcuts } from "../shortcuts/GlobalShortcuts"
import { DraftsProvider } from "./drafts/DraftsProvider"
import { focusChatOnClick } from "./focusChatOnClick"
import { KickoffProvider } from "./kickoff/KickoffProvider"
import { NewSessionView } from "./NewSessionView"
import { SessionSidebar } from "./sidebar/SessionSidebar"
import { SessionWithSubagents } from "./subagents/SessionWithSubagents"
import { useSubagentTrail } from "./subagents/useSubagentTrail"
import { RenameTagDialog } from "./tags/RenameTagDialog"
import { SessionTagsDialog } from "./tags/SessionTagsDialog"
import { ImportT3Dialog } from "../importers/t3/ImportT3Dialog"

/**
 * The sidebar of sessions beside the open session, a new chat or a draft of
 * one. Subagents open beside their parent, which stays selected in the
 * sidebar.
 */
export function SessionsScreen() {
  const { selectedId, trail, select, open, back, close } = useSubagentTrail()

  // The new chat or draft shown when no session is: its draft (once it has
  // one) and a key that changes only when another is opened, so the first
  // keystroke making it a draft doesn't remount the composer.
  const [draft, setDraft] = useState<{ id: string | null; key: number }>({
    id: null,
    key: 0,
  })

  const selectSession = (id: SessionId | null) => {
    select(id)
    if (id === null || draft.id !== null)
      setDraft((current) => ({ id: null, key: current.key + 1 }))
  }

  const selectDraft = (id: string) => {
    select(null)
    setDraft((current) => ({ id, key: current.key + 1 }))
  }

  return (
    <DraftsProvider>
      <KickoffProvider>
        <SidebarProvider className="min-h-0 flex-1">
          <GlobalShortcuts onNewChat={() => selectSession(null)} />
          <ImportT3Dialog onImported={selectSession} />
          <SessionTagsDialog />
          <RenameTagDialog />
          <ResizableSidebarLayout
            sidebar={
              <SessionSidebar
                selectedId={selectedId}
                selectedDraftId={selectedId === null ? draft.id : null}
                onSelect={selectSession}
                onSelectDraft={selectDraft}
              />
            }
          >
            <SidebarInset
              data-focus-area="chat"
              // Focusable, so a click anywhere in it (even to select text) keeps
              // the focus in this pane; a click puts the cursor in the message box.
              tabIndex={-1}
              onClick={focusChatOnClick}
              className="h-full min-h-0 min-w-0 outline-none"
            >
              {selectedId ? (
                <SessionWithSubagents
                  key={selectedId}
                  id={selectedId}
                  trail={trail}
                  onOpen={open}
                  onBack={back}
                  onClose={close}
                />
              ) : (
                <NewSessionView
                  key={draft.key}
                  draftId={draft.id}
                  onDraftCreated={(id) =>
                    setDraft((current) => ({ ...current, id }))
                  }
                  onStarted={selectSession}
                />
              )}
            </SidebarInset>
          </ResizableSidebarLayout>
        </SidebarProvider>
      </KickoffProvider>
    </DraftsProvider>
  )
}

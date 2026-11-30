import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { GlobalShortcuts } from "../shortcuts/GlobalShortcuts"
import { focusChatOnClick } from "./focusChatOnClick"
import { NewSessionView } from "./NewSessionView"
import { SessionSidebar } from "./sidebar/SessionSidebar"
import { SessionWithSubagents } from "./subagents/SessionWithSubagents"
import { useSubagentTrail } from "./subagents/useSubagentTrail"
import { ImportT3Dialog } from "../importers/t3/ImportT3Dialog"

/**
 * The sidebar of sessions beside the open session or a new draft. Subagents
 * open beside their parent, which stays selected in the sidebar.
 */
export function SessionsScreen() {
  const { selectedId, trail, select, open, back, close } = useSubagentTrail()

  return (
    <SidebarProvider className="min-h-0 flex-1">
      <GlobalShortcuts onNewChat={() => select(null)} />
      <ImportT3Dialog onImported={select} />
      <ResizableSidebarLayout
        sidebar={<SessionSidebar selectedId={selectedId} onSelect={select} />}
      >
        <SidebarInset
          data-focus-area="chat"
          // Focusable, so a click anywhere in it (even to select text) keeps
          // the focus in this pane; the lighter background marks the pane with focus.
          tabIndex={-1}
          onClick={focusChatOnClick}
          className="h-full min-h-0 min-w-0 outline-none focus-within:bg-sidebar"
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
            <NewSessionView onStarted={select} />
          )}
        </SidebarInset>
      </ResizableSidebarLayout>
    </SidebarProvider>
  )
}

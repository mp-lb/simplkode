import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { GlobalShortcuts } from "../shortcuts/GlobalShortcuts"
import { NewSessionView } from "./NewSessionView"
import { SessionSidebar } from "./sidebar/SessionSidebar"
import { SessionWithSubagents } from "./subagents/SessionWithSubagents"
import { useSubagentTrail } from "./subagents/useSubagentTrail"

/**
 * The sidebar of sessions beside the open session or a new draft. Subagents
 * open beside their parent, which stays selected in the sidebar.
 */
export function SessionsScreen() {
  const { selectedId, trail, select, open, back, close } = useSubagentTrail()

  return (
    <SidebarProvider className="min-h-0 flex-1">
      <GlobalShortcuts onNewChat={() => select(null)} />
      <ResizableSidebarLayout
        sidebar={<SessionSidebar selectedId={selectedId} onSelect={select} />}
      >
        <SidebarInset data-focus-area="chat" className="h-full min-h-0 min-w-0">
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

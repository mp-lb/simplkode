import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DevBanner } from "../DevBanner"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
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
    <TooltipProvider>
      <SidebarProvider className="min-h-0 flex-1">
        <ResizableSidebarLayout
          sidebar={<SessionSidebar selectedId={selectedId} onSelect={select} />}
        >
          <SidebarInset className="h-full min-h-0 min-w-0">
            <DevBanner />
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
    </TooltipProvider>
  )
}

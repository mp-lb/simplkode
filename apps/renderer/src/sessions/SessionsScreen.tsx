import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DevBanner } from "../DevBanner"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { NewSessionView } from "./NewSessionView"
import { SessionSidebar } from "./SessionSidebar"
import { SessionView } from "./SessionView"

/** The sidebar of sessions beside the open session or a new draft. */
export function SessionsScreen() {
  const [selectedId, setSelectedId] = useState<SessionId | null>(null)

  return (
    <TooltipProvider>
      <SidebarProvider className="min-h-0 flex-1">
        <ResizableSidebarLayout
          sidebar={
            <SessionSidebar selectedId={selectedId} onSelect={setSelectedId} />
          }
        >
          <SidebarInset className="h-full min-h-0 min-w-0">
            <DevBanner />
            {selectedId ? (
              <SessionView key={selectedId} id={selectedId} />
            ) : (
              <NewSessionView onStarted={setSelectedId} />
            )}
          </SidebarInset>
        </ResizableSidebarLayout>
      </SidebarProvider>
    </TooltipProvider>
  )
}

import type { ThreadId } from "@mp-lb/simplcode-contracts"
import { useState } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { usePrimaryEnvironmentId } from "~/state/environments"
import { DevBanner } from "../DevBanner"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { NewSessionView } from "./NewSessionView"
import { SessionSidebar } from "./SessionSidebar"
import { SessionView } from "./SessionView"

/** The sidebar of sessions beside the open session or a new draft. */
export function SessionsScreen() {
  const environmentId = usePrimaryEnvironmentId()
  const [selectedId, setSelectedId] = useState<ThreadId | null>(null)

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
            {selectedId && environmentId ? (
              <SessionView
                key={selectedId}
                environmentId={environmentId}
                threadId={selectedId}
              />
            ) : (
              <NewSessionView onStarted={setSelectedId} />
            )}
          </SidebarInset>
        </ResizableSidebarLayout>
      </SidebarProvider>
    </TooltipProvider>
  )
}

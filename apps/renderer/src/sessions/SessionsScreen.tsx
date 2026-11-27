import { useEffect, useState } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DevBanner } from "../DevBanner"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { NewSessionView } from "./NewSessionView"
import type { Selection } from "./Selection"
import { SessionSidebar } from "./SessionSidebar"
import { SessionView } from "./SessionView"
import { useSessions } from "./state/useSessions"

/** The sidebar of sessions beside the selected session or a new draft. */
export function SessionsScreen() {
  const sessions = useSessions()
  const [selection, setSelection] = useState<Selection>({ kind: "draft" })
  const { open } = sessions

  const selectedId = selection.kind === "session" ? selection.id : undefined
  const selected = selectedId ? sessions.details[selectedId] : undefined

  useEffect(() => {
    if (selectedId && !selected) void open(selectedId)
  }, [selectedId, selected, open])

  return (
    <TooltipProvider>
      <SidebarProvider className="min-h-0 flex-1">
        <ResizableSidebarLayout
          sidebar={
            <SessionSidebar
              summaries={sessions.summaries}
              selection={selection}
              onSelect={setSelection}
            />
          }
        >
          <SidebarInset className="h-full min-h-0 min-w-0">
            <DevBanner />
            {selection.kind === "draft" ? (
              <NewSessionView
                onCreate={async (input) => {
                  const session = await sessions.create(input)
                  setSelection({ kind: "session", id: session.id })
                  return session
                }}
              />
            ) : selected ? (
              <SessionView session={selected} />
            ) : null}
          </SidebarInset>
        </ResizableSidebarLayout>
      </SidebarProvider>
    </TooltipProvider>
  )
}

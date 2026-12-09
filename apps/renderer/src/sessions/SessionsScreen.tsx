import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { useProvideCurrentChat } from "../palette/useProvideCurrentChat"
import { useProvideOpenChat } from "../palette/useProvideOpenChat"
import { GlobalShortcuts } from "../shortcuts/GlobalShortcuts"
import { focusChatOnClick } from "./focusChatOnClick"
import { KickoffProvider } from "./kickoff/KickoffProvider"
import { SessionsDialogs } from "./SessionsDialogs"
import { SessionsMain } from "./SessionsMain"
import { SessionSidebar } from "./sidebar/SessionSidebar"
import { useSessionsScreen } from "./useSessionsScreen"
import { ImportChatsDialog } from "../importers/ImportChatsDialog"

/**
 * The sidebar of sessions beside the open session, a new chat or a draft of
 * one. Subagents open beside their parent, which stays selected in the
 * sidebar.
 */
export function SessionsScreen() {
  const screen = useSessionsScreen()
  useProvideOpenChat(screen.selectSession, screen.selectDraft)
  useProvideCurrentChat(screen.selectedId)

  return (
    <KickoffProvider>
      <SidebarProvider className="min-h-0 flex-1">
        <GlobalShortcuts onNewChat={() => screen.selectSession(null)} />
        <ImportChatsDialog from="t3" onImported={screen.selectSession} />
        <ImportChatsDialog from="claude" onImported={screen.selectSession} />
        <SessionsDialogs />
        <ResizableSidebarLayout
          sidebar={
            <SessionSidebar
              selectedId={screen.selectedId}
              selectedDraftId={
                screen.selectedId === null ? screen.draft.id : null
              }
              onSelect={screen.selectSession}
              onSelectDraft={screen.selectDraft}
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
            <SessionsMain screen={screen} />
          </SidebarInset>
        </ResizableSidebarLayout>
      </SidebarProvider>
    </KickoffProvider>
  )
}

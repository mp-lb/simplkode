import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { GlobalShortcuts } from "../shortcuts/GlobalShortcuts"
import { DraftsProvider } from "./drafts/DraftsProvider"
import { focusChatOnClick } from "./focusChatOnClick"
import { SessionInfoDialog } from "./info/SessionInfoDialog"
import { KickoffProvider } from "./kickoff/KickoffProvider"
import { SessionsMain } from "./SessionsMain"
import { SessionSidebar } from "./sidebar/SessionSidebar"
import { DeleteTagDialog } from "./tags/DeleteTagDialog"
import { RenameTagDialog } from "./tags/RenameTagDialog"
import { SessionTagsDialog } from "./tags/SessionTagsDialog"
import { useSessionsScreen } from "./useSessionsScreen"
import { ImportT3Dialog } from "../importers/t3/ImportT3Dialog"

/**
 * The sidebar of sessions beside the open session, a new chat or a draft of
 * one. Subagents open beside their parent, which stays selected in the
 * sidebar.
 */
export function SessionsScreen() {
  const screen = useSessionsScreen()

  return (
    <DraftsProvider>
      <KickoffProvider>
        <SidebarProvider className="min-h-0 flex-1">
          <GlobalShortcuts onNewChat={() => screen.selectSession(null)} />
          <ImportT3Dialog onImported={screen.selectSession} />
          <SessionTagsDialog />
          <SessionInfoDialog />
          <RenameTagDialog />
          <DeleteTagDialog />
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
    </DraftsProvider>
  )
}

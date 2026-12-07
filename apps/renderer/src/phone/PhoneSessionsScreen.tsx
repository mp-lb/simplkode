import { SquarePen } from "lucide-react"
import type { CSSProperties } from "react"
import { Button } from "@/components/ui/button"
import { SidebarProvider } from "@/components/ui/sidebar"
import { KickoffProvider } from "../sessions/kickoff/KickoffProvider"
import { SessionsDialogs } from "../sessions/SessionsDialogs"
import { useSessionsData } from "../sessions/data/useSessionsData"
import { SessionsMain } from "../sessions/SessionsMain"
import { SessionSidebar } from "../sessions/sidebar/SessionSidebar"
import { useSessionsScreen } from "../sessions/useSessionsScreen"
import { BackButton } from "./BackButton"
import { ConnectionStatus } from "./ConnectionStatus"
import { PhoneAppBar } from "./PhoneAppBar"
import { PhoneListState } from "./PhoneListState"
import { PhoneMenu } from "./PhoneMenu"
import type { PhoneRemote } from "./PhoneRemote"
import { usePhoneView } from "./usePhoneView"

// The chat list fills the phone's width instead of a sidebar's.
const fullWidth = { "--sidebar-width": "100%" } as CSSProperties

/**
 * The window's sessions screen, one pane at a time: the chat list, then a
 * chat (or a new one) in its place, with back to return. Subagents open in
 * their parent's place, and the phone's back gesture returns to the list.
 */
export function PhoneSessionsScreen({ remote }: { remote: PhoneRemote }) {
  const screen = useSessionsScreen()
  const { view, showChat, showList } = usePhoneView()
  const { sessions } = useSessionsData()

  return (
    <KickoffProvider>
      <SidebarProvider className="min-h-0 flex-1 flex-col">
        <SessionsDialogs />
        {view === "list" ? (
          <>
            <PhoneAppBar
              title={
                <>
                  <h1 className="font-medium">Chats</h1>
                  <ConnectionStatus remote={remote} />
                </>
              }
              end={
                <>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="New chat"
                    onClick={() => {
                      screen.selectSession(null)
                      showChat()
                    }}
                  >
                    <SquarePen />
                  </Button>
                  <PhoneMenu remote={remote} />
                </>
              }
            />
            {sessions === null ? (
              <PhoneListState remote={remote} />
            ) : (
              <div className="flex min-h-0 flex-1" style={fullWidth}>
                <SessionSidebar
                  selectedId={screen.selectedId}
                  selectedDraftId={
                    screen.selectedId === null ? screen.draft.id : null
                  }
                  onSelect={(id) => {
                    screen.selectSession(id)
                    if (id !== null) showChat()
                  }}
                  onSelectDraft={(id) => {
                    screen.selectDraft(id)
                    showChat()
                  }}
                />
              </div>
            )}
          </>
        ) : screen.selectedId ? (
          // A session's own header has room for back and the status.
          <main className="flex min-h-0 flex-1 flex-col">
            <SessionsMain
              screen={screen}
              stacked
              headerStart={
                <>
                  <BackButton onClick={showList} />
                  <ConnectionStatus remote={remote} />
                </>
              }
            />
          </main>
        ) : (
          <>
            <PhoneAppBar
              start={<BackButton onClick={showList} />}
              title={
                <>
                  <h1 className="font-medium">New chat</h1>
                  <ConnectionStatus remote={remote} />
                </>
              }
            />
            <main className="flex min-h-0 flex-1 flex-col">
              <SessionsMain screen={screen} stacked />
            </main>
          </>
        )}
      </SidebarProvider>
    </KickoffProvider>
  )
}

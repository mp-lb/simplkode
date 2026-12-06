import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { useAtom } from "jotai"
import { ResizableSidebarLayout } from "../layout/ResizableSidebarLayout"
import { focusChatOnClick } from "../sessions/focusChatOnClick"
import { QuickChatView } from "./QuickChatView"
import { selectedQuickChatAtom } from "./selectedQuickChatAtom"
import { QuickChatSidebar } from "./sidebar/QuickChatSidebar"

/**
 * Quick chats: questions to any model with the user's own key, beside the
 * list of earlier ones. Kept apart from agents' sessions.
 */
export function QuickChatScreen() {
  const [selectedId, setSelectedId] = useAtom(selectedQuickChatAtom)

  return (
    <SidebarProvider className="min-h-0 flex-1">
      <ResizableSidebarLayout
        sidebar={
          <QuickChatSidebar selectedId={selectedId} onSelect={setSelectedId} />
        }
      >
        <SidebarInset
          data-focus-area="chat"
          tabIndex={-1}
          onClick={focusChatOnClick}
          className="h-full min-h-0 min-w-0 outline-none"
        >
          <QuickChatView
            key={selectedId ?? "new"}
            id={selectedId}
            onSelect={setSelectedId}
          />
        </SidebarInset>
      </ResizableSidebarLayout>
    </SidebarProvider>
  )
}

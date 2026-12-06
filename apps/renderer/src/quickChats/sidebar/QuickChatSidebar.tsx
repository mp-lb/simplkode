import type { QuickChatId } from "@mp-lb/simplcode-app"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { WorkingLoader } from "../../components/workingLoader/WorkingLoader"
import { useQuickChats } from "../data/useQuickChats"

/** The quick chats, most recent first. */
export function QuickChatSidebar({
  selectedId,
  onSelect,
}: {
  selectedId: QuickChatId | null
  onSelect: (id: QuickChatId) => void
}) {
  const chats = useQuickChats()

  return (
    <Sidebar
      collapsible="none"
      aria-label="Quick chats"
      className="w-full border-r-0 bg-background"
    >
      <SidebarContent className="gap-0 overflow-hidden">
        <ScrollArea className="min-h-0 flex-1">
          {chats !== null && chats.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              Your quick chats show here.
            </p>
          ) : null}
          <SidebarMenu className="p-2">
            {(chats ?? []).map((chat) => (
              <SidebarMenuItem key={chat.id}>
                <SidebarMenuButton
                  isActive={chat.id === selectedId}
                  onClick={() => onSelect(chat.id)}
                >
                  <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                  {chat.answering ? <WorkingLoader label="Answering" /> : null}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </ScrollArea>
      </SidebarContent>
    </Sidebar>
  )
}

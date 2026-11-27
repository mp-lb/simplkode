import type { SessionId } from "@mp-lb/simplcode-sessions"
import { CircleAlert, LoaderCircle, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useSessionList } from "./data/useSessionList"

type SessionSidebarProps = {
  selectedId: SessionId | null
  onSelect: (id: SessionId | null) => void
}

/** Every session, most recently active first, and a way to start one. */
export function SessionSidebar({ selectedId, onSelect }: SessionSidebarProps) {
  const sessions = useSessionList()

  return (
    <Sidebar collapsible="none" className="w-full border-r-0">
      <SidebarHeader className="flex-row items-center justify-between px-3 py-2">
        <span className="text-sm font-medium">Sessions</span>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="New session"
          onClick={() => onSelect(null)}
        >
          <Plus />
        </Button>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu className="px-2">
          {sessions.map((session) => (
            <SidebarMenuItem key={session.id}>
              <SidebarMenuButton
                isActive={session.id === selectedId}
                onClick={() => onSelect(session.id)}
              >
                <span className="truncate">{session.title}</span>
                {session.status === "running" ? (
                  <LoaderCircle
                    aria-label="Running"
                    className="ml-auto animate-spin"
                  />
                ) : session.status === "waiting" ? (
                  <CircleAlert
                    aria-label="Waiting for you"
                    className="ml-auto text-amber-600"
                  />
                ) : null}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>
  )
}

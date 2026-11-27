import type { SessionSummary } from "@mp-lb/simplcode-session"
import { PlusIcon } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { getDevBuild } from "../getDevBuild"
import { UpdatesDialog } from "../UpdatesDialog"
import type { Selection } from "./Selection"
import { SessionStatusIcon } from "./SessionStatusIcon"

type SessionSidebarProps = {
  summaries: SessionSummary[]
  selection: Selection
  onSelect: (selection: Selection) => void
}

export function SessionSidebar({
  summaries,
  selection,
  onSelect,
}: SessionSidebarProps) {
  return (
    <Sidebar collapsible="none" className="w-full border-r-0">
      <SidebarHeader>
        <span className="px-2 py-1 text-sm font-medium">
          🎼 Simplcode{getDevBuild() ? " Dev" : ""}
        </span>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={selection.kind === "draft"}
              onClick={() => onSelect({ kind: "draft" })}
            >
              <PlusIcon />
              <span>New session</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Sessions</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {summaries.map((summary) => (
                <SidebarMenuItem key={summary.id}>
                  <SidebarMenuButton
                    isActive={
                      selection.kind === "session" &&
                      selection.id === summary.id
                    }
                    onClick={() =>
                      onSelect({ kind: "session", id: summary.id })
                    }
                  >
                    <span className="truncate">{summary.title}</span>
                    <SessionStatusIcon status={summary.status} />
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UpdatesDialog />
      </SidebarFooter>
    </Sidebar>
  )
}

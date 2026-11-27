import type { ThreadId } from "@mp-lb/simplcode-contracts"
import { LoaderCircle, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useVisibleThreadShells } from "~/state/entities"
import { usePrimaryEnvironmentId } from "~/state/environments"
import { runningStatuses } from "./runningStatuses"

type SessionSidebarProps = {
  selectedId: ThreadId | null
  onSelect: (threadId: ThreadId | null) => void
}

/** The local server's sessions, newest first, and a way to start one. */
export function SessionSidebar({ selectedId, onSelect }: SessionSidebarProps) {
  const environmentId = usePrimaryEnvironmentId()
  const shells = useVisibleThreadShells()
    .filter((shell) => shell.environmentId === environmentId)
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))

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
          {shells.map((shell) => (
            <SidebarMenuItem key={shell.id}>
              <SidebarMenuButton
                isActive={shell.id === selectedId}
                onClick={() => onSelect(shell.id)}
              >
                <span className="truncate">{shell.title}</span>
                {runningStatuses.has(shell.runtime?.status ?? "") ? (
                  <LoaderCircle
                    aria-label="Running"
                    className="ml-auto animate-spin"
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

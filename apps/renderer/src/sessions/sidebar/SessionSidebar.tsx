import type { SessionId } from "@mp-lb/simplcode-sessions"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar"
import { useSessionLabels } from "../data/useSessionLabels"
import { useSessionList } from "../data/useSessionList"
import { SessionRow } from "./SessionRow"
import { SidebarSection } from "./SidebarSection"
import { useCollapsedSections } from "./useCollapsedSections"
import { useNow } from "./useNow"
import { nextWake } from "./nextWake"
import type { SectionId } from "./SectionId"
import { sortIntoSections } from "./sortIntoSections"

type SessionSidebarProps = {
  selectedId: SessionId | null
  onSelect: (id: SessionId | null) => void
}

const SECTIONS: ReadonlyArray<{ id: SectionId; title: string }> = [
  { id: "active", title: "Active" },
  { id: "working", title: "Working" },
  { id: "snoozed", title: "Snoozed" },
  { id: "settled", title: "Settled" },
]

/**
 * Every session under collapsible headings (active, working, snoozed and
 * settled), and a way to start one. Empty sections other than active hide.
 */
export function SessionSidebar({ selectedId, onSelect }: SessionSidebarProps) {
  const sessions = useSessionList()
  const labels = useSessionLabels()
  const now = useNow((now) => nextWake(labels, now))
  const sections = sortIntoSections(sessions, labels, now)
  const { collapsed, toggle } = useCollapsedSections()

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
      <SidebarContent className="gap-0">
        {SECTIONS.map(({ id, title }) =>
          id !== "active" && sections[id].length === 0 ? null : (
            <SidebarSection
              key={id}
              title={title}
              count={sections[id].length}
              collapsed={collapsed.has(id)}
              onToggle={() => toggle(id)}
            >
              {sections[id].map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  labels={labels.get(session.id)}
                  now={now}
                  selected={session.id === selectedId}
                  onSelect={() => onSelect(session.id)}
                />
              ))}
            </SidebarSection>
          )
        )}
      </SidebarContent>
    </Sidebar>
  )
}

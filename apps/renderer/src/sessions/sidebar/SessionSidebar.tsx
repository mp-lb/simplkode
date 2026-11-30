import type { SessionId } from "@mp-lb/simplcode-sessions"
import { Plus } from "lucide-react"
import { useEffect } from "react"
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
import { stepChat } from "./stepChat"
import { stepSection } from "./stepSection"
import { useSidebarShortcuts } from "./useSidebarShortcuts"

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
 * While it has focus, j and k move between chats and Tab between sections.
 */
export function SessionSidebar({ selectedId, onSelect }: SessionSidebarProps) {
  const sessions = useSessionList()
  const labels = useSessionLabels()
  const now = useNow((now) => nextWake(labels, now))
  const sections = sortIntoSections(sessions, labels, now)
  const { collapsed, toggle } = useCollapsedSections()

  const shown = SECTIONS.filter(
    ({ id }) => id === "active" || sections[id].length > 0
  )

  const sectionOf = (id: SessionId | null) =>
    shown.find((section) => sections[section.id].some((s) => s.id === id))
      ?.id ?? null

  const shortcutsRef = useSidebarShortcuts({
    stepChat: (step) => {
      const ids = shown
        .filter(({ id }) => !collapsed.has(id))
        .flatMap(({ id }) => sections[id].map((session) => session.id))

      const next = stepChat(ids, selectedId, step)
      if (next) onSelect(next)
    },
    stepSection: (step) => {
      const target = stepSection(
        shown.filter(({ id }) => sections[id].length > 0).map(({ id }) => id),
        sectionOf(selectedId),
        step
      )

      if (!target) return
      if (collapsed.has(target)) toggle(target)
      onSelect(sections[target][0]!.id)
    },
  })

  // Keeps the selected chat in view as the keyboard moves through the list.
  useEffect(() => {
    if (selectedId)
      document
        .querySelector(`[data-session-id="${selectedId}"]`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selectedId])

  return (
    <Sidebar
      ref={shortcutsRef}
      collapsible="none"
      tabIndex={-1}
      data-focus-area="sidebar"
      aria-label="Chats"
      className="group/chats w-full border-r-0 outline-none"
    >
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
        {shown.map(({ id, title }) => (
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
        ))}
      </SidebarContent>
    </Sidebar>
  )
}

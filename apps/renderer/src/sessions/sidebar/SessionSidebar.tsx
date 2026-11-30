import type { SessionId } from "@mp-lb/simplcode-sessions"
import { Plus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar"
import { useSessionLabels } from "../data/useSessionLabels"
import { useSessionList } from "../data/useSessionList"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { SessionRow } from "./SessionRow"
import { SidebarSection } from "./SidebarSection"
import { useCollapsedSections } from "./useCollapsedSections"
import { useNow } from "./useNow"
import { nextWake } from "./nextWake"
import type { SectionId } from "./SectionId"
import { sortIntoSections } from "./sortIntoSections"
import { stepChat } from "./stepChat"
import { stepSection } from "./stepSection"
import { useArchiveConfirm } from "./useArchiveConfirm"
import { useSidebarShortcuts } from "./useSidebarShortcuts"

type SessionSidebarProps = {
  selectedId: SessionId | null
  onSelect: (id: SessionId | null) => void
}

const SECTIONS: ReadonlyArray<{ id: SectionId; title: string }> = [
  { id: "pinned", title: "Pinned" },
  { id: "idle", title: "Idle" },
  { id: "working", title: "Working" },
  { id: "snoozed", title: "Snoozed" },
  { id: "archived", title: "Archived" },
]

/**
 * Every session under collapsible headings (pinned, idle, working, snoozed
 * and archived), and a way to start one. Empty sections other than idle
 * hide. While it has focus, j and k move between chats, Tab between
 * sections, and a archives the selected chat once Enter confirms it. Moving
 * into a collapsed section shows it while a chat in it is selected.
 */
export function SessionSidebar({ selectedId, onSelect }: SessionSidebarProps) {
  const sessions = useSessionList()
  const labels = useSessionLabels()
  const now = useNow((now) => nextWake(labels, now))
  const sections = sortIntoSections(sessions, labels, now)
  const { collapsed, toggle } = useCollapsedSections()
  const connection = useSessionsConnection()
  const [confirming, setConfirming] = useState<SessionId | null>(null)

  const shown = SECTIONS.filter(
    ({ id }) => id === "idle" || sections[id].length > 0
  )

  const sectionOf = (id: SessionId | null) =>
    shown.find((section) => sections[section.id].some((s) => s.id === id))
      ?.id ?? null

  // A collapsed section shows as open while one of its chats is selected.
  const selectedSection = sectionOf(selectedId)
  const isOpen = (id: SectionId) => !collapsed.has(id) || id === selectedSection

  // Every chat in sidebar order, collapsed sections included: moving into one
  // shows it until the selection moves out.
  const listed = () =>
    shown.flatMap(({ id }) => sections[id].map((session) => session.id))

  // A chat picked with the keyboard takes the focus, as well as the selection.
  const focusSelected = useRef(false)

  const focusRow = (id: SessionId) => {
    const row = document.querySelector(`[data-session-id="${id}"]`)
    row?.scrollIntoView({ block: "nearest" })
    row
      ?.querySelector<HTMLElement>('[data-sidebar="menu-button"]')
      ?.focus({ preventScroll: true })
  }

  function selectByKey(id: SessionId) {
    if (id === selectedId) return focusRow(id)
    focusSelected.current = true
    onSelect(id)
  }

  const archive = (id: SessionId, archived: boolean) => {
    if (connection) void callSessions(connection.app.archive({ id, archived }))
  }

  // Archiving moves to the next chat down, or up from the last one.
  const confirmArchive = () => {
    if (!confirming) return
    const ids = listed()
    const index = ids.indexOf(confirming)
    const next = ids[index + 1] ?? ids[index - 1] ?? null
    archive(confirming, true)
    setConfirming(null)
    if (confirming === selectedId && next) selectByKey(next)
  }

  useArchiveConfirm(confirming !== null, confirmArchive, () =>
    setConfirming(null)
  )

  useSidebarShortcuts({
    stepChat: (step) => {
      const next = stepChat(listed(), selectedId, step)
      if (next) selectByKey(next)
    },
    stepSection: (step) => {
      const target = stepSection(
        shown.filter(({ id }) => sections[id].length > 0).map(({ id }) => id),
        sectionOf(selectedId),
        step
      )

      if (target) selectByKey(sections[target][0]!.id)
    },
    pin: () => {
      if (selectedId && connection)
        void callSessions(
          connection.app.pin({
            id: selectedId,
            pinned: labels.get(selectedId)?.pinnedAt == null,
          })
        )
    },
    // An archived chat comes back at once; archiving asks first.
    archive: () => {
      if (!selectedId) return
      if (labels.get(selectedId)?.archived) archive(selectedId, false)
      else setConfirming(selectedId)
    },
  })

  // Keeps the selected chat in view, and focuses it when the keyboard picked it.
  useEffect(() => {
    if (!selectedId) return
    if (focusSelected.current) {
      focusSelected.current = false
      focusRow(selectedId)
    } else
      document
        .querySelector(`[data-session-id="${selectedId}"]`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selectedId])

  return (
    <Sidebar
      collapsible="none"
      tabIndex={-1}
      data-focus-area="sidebar"
      aria-label="Chats"
      // Only the chat lights up when it has focus; the sidebar keeps the dark
      // background, so the selected chat stands out.
      className="group/chats w-full border-r-0 bg-background outline-none"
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
      <SidebarContent className="gap-0 overflow-hidden">
        <ScrollArea className="h-full">
          {shown.map(({ id, title }) => (
            <SidebarSection
              key={id}
              title={title}
              count={sections[id].length}
              collapsed={!isOpen(id)}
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
                  confirmArchive={
                    session.id === confirming
                      ? {
                          onConfirm: confirmArchive,
                          onCancel: () => setConfirming(null),
                        }
                      : null
                  }
                />
              ))}
            </SidebarSection>
          ))}
        </ScrollArea>
      </SidebarContent>
    </Sidebar>
  )
}

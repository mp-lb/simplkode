import { type Draft, isActiveJob, type Job } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom, useSetAtom } from "jotai"
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sidebar, SidebarContent } from "@/components/ui/sidebar"
import { useRepos } from "../../repos/useRepos"
import { useSessionLabels } from "../data/useSessionLabels"
import { useSessionList } from "../data/useSessionList"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useDeleteDraft } from "../drafts/useDeleteDraft"
import { useDrafts } from "../drafts/useDrafts"
import { useDuplicateChat } from "../drafts/useDuplicateChat"
import { tagEditorAtom } from "../tags/tagEditorAtom"
import { notesEditorAtom } from "../notes/notesEditorAtom"
import { renameAtom } from "../title/renameAtom"
import { chatFilterTags } from "./chatFilterTags"
import { draftFilterTags } from "./draftFilterTags"
import { useFilterTags } from "./useFilterTags"
import {
  clickTag,
  isFiltering,
  matchesTagFilter,
  type TagFilter,
} from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"
import { useLocks } from "../../locks/useLocks"
import { AttentionBlock } from "./AttentionBlock"
import { SidebarFilters } from "./SidebarFilters"
import { moveSessionAtom } from "./moveSessionAtom"
import { draftRowRepos } from "./draftRowRepos"
import { DraftRow } from "./DraftRow"
import { jobCenterOpenAtom } from "../../jobCenter/jobCenterOpenAtom"
import { JobRow } from "../../jobs/JobRow"
import { jobTitle } from "../../jobs/jobTitle"
import { useJobs } from "../../jobs/useJobs"
import { SessionRow } from "./SessionRow"
import { sessionRowRepos } from "./sessionRowRepos"
import { needsAttention } from "./needsAttention"
import { orderAttention } from "./orderAttention"
import { heldSession } from "./heldSession"
import { SidebarSection } from "./SidebarSection"
import type { SectionAction } from "./SectionAction"
import { sectionActions } from "./sectionActions"
import { SectionMenuItems } from "./SectionMenuItems"
import { useSectionActions } from "./useSectionActions"
import { deleteArchivedChatsAtom } from "../../jobs/deleteArchivedChatsAtom"
import { useCollapsedSections } from "./useCollapsedSections"
import { useNow } from "./useNow"
import { nextWake } from "./nextWake"
import { formatWake } from "./formatWake"
import { dueAt } from "../schedules/dueAt"
import { isDue } from "../schedules/isDue"
import { nextDueChange } from "../schedules/nextDueChange"
import type { SectionId } from "./SectionId"
import { sortIntoSections } from "./sortIntoSections"
import { navigableSections } from "./navigableSections"
import { listNavigation as nav } from "../../lib/listNavigation"
import { useSidebarShortcuts } from "./useSidebarShortcuts"
import { snoozeDialogAtom } from "../snooze/snoozeDialogAtom"
import { usePinDrag } from "./usePinDrag"
import { useProviders } from "../data/useProviders"
import { focusChat } from "../../shortcuts/focusChat"
import { recordUndoAtom } from "../../undo/recordUndoAtom"
import { useUndoHandler } from "../../undo/useUndoHandler"
import { usePinSession } from "../pin/usePinSession"
import { usePinUndo } from "../pin/usePinUndo"
import { useSnoozeUndo } from "../snooze/useSnoozeUndo"
import { isSnoozed } from "./isSnoozed"

type SessionSidebarProps = {
  selectedId: SessionId | null
  /** The draft open in place of a session, if any. */
  selectedDraftId: string | null
  onSelect: (id: SessionId | null) => void
  onSelectDraft: (id: string) => void
}

// Pins first; waiting, snoozed, scheduled, cleaning up and archived sit at the bottom, out of the way.
const SECTIONS: ReadonlyArray<{ id: SectionId; title: string }> = [
  { id: "attention", title: "Needs attention" },
  { id: "pinned", title: "Pinned" },
  { id: "quickChats", title: "Quick chats" },
  { id: "drafts", title: "Drafts" },
  { id: "idle", title: "Idle" },
  { id: "working", title: "Working" },
  { id: "waiting", title: "Waiting" },
  { id: "snoozed", title: "Snoozed" },
  { id: "scheduled", title: "Scheduled" },
  { id: "cleanup", title: "Cleaning up" },
  { id: "archived", title: "Archived" },
]

/**
 * Every session, and every draft of a new chat, under collapsible headings
 * (pinned, quick chats, drafts, idle, working, waiting, snoozed, scheduled,
 * cleaning up and archived), and above the
 * filters, the chats needing attention that they hide. New chats start
 * from the toolbar. Empty sections other than idle
 * hide. While it has focus, j and k move between chats, Tab between
 * sections, mod+l collapses the selected chat's section (and opens it again), and mod+e archives the selected chat (or deletes the selected draft). The
 * keys skip collapsed sections, so a long one like Archived never opens by
 * accident; collapsing the selected chat's section deselects it, for a new
 * chat, and the next mod+l undoes that, however it was collapsed. A
 * scheduled draft waits in Scheduled, and moves to Drafts once
 * it's due, until it's launched.
 */
export function SessionSidebar({
  selectedId,
  selectedDraftId,
  onSelect,
  onSelectDraft,
}: SessionSidebarProps) {
  const labels = useSessionLabels()
  // Each row's repos; repos deleted since are left out.
  const reposById = new Map(useRepos().map((repo) => [repo.id, repo]))
  const { byId: draftsById } = useDrafts()
  const removeDraft = useDeleteDraft()

  const now = useNow((now) => {
    const wakes = [
      nextWake(labels, now),
      nextDueChange(draftsById?.values() ?? [], now),
    ].filter((at) => at !== null)

    return wakes.length > 0 ? Math.min(...wakes) : null
  })

  const {
    tags: allTags,
    counts: tagCounts,
    pinned: pinnedTags,
    repos: repoTags,
  } = useFilterTags(now)

  const [tagFilterState, setTagFilter] = useAtom(tagFilterAtom)

  // A picked tag no chat has any more doesn't filter.
  const filter: TagFilter = {
    match: tagFilterState.match,
    included: tagFilterState.included.filter((tag) => allTags.includes(tag)),
    excluded: tagFilterState.excluded.filter((tag) => allTags.includes(tag)),
  }

  // A picked tag that no unarchived chat or draft has any more leaves the
  // filter (say, once its last chat is archived). Not before data loads.
  const tagsLoaded = labels.size > 0 || (draftsById?.size ?? 0) > 0

  const stale = [...tagFilterState.included, ...tagFilterState.excluded].some(
    (tag) => !allTags.includes(tag)
  )

  useEffect(() => {
    if (tagsLoaded && stale)
      setTagFilter((current) => ({
        ...current,
        included: current.included.filter((tag) => allTags.includes(tag)),
        excluded: current.excluded.filter((tag) => allTags.includes(tag)),
      }))
  }, [tagsLoaded, stale, allTags, setTagFilter])

  const shows = (tags: ReadonlyArray<string>) => matchesTagFilter(tags, filter)

  // The chat last opened from Needs attention, which it keeps on top.
  const [needsAttentionHold, setNeedsAttentionHold] =
    useState<SessionId | null>(null)

  // Running and stuck jobs fill Cleaning up; archived chats whose worktrees
  // are being removed sit there as their jobs, out of Archived. Done ones
  // are only history, in the toolbar's job center.
  const jobs = useJobs().filter(isActiveJob)
  const setJobCenterOpen = useSetAtom(jobCenterOpenAtom)

  // An archived chat's worktree cleanup opens its chat (read-only, showing
  // the job); other jobs have no chat, so they open the job center.
  const openJob = (job: Job) => {
    if (job.task.type === "clean_up_worktrees") onSelect(job.task.sessionId)
    else setJobCenterOpen(true)
  }

  const cleaningUp = new Set(
    jobs.flatMap((job) =>
      job.task.type === "clean_up_worktrees" ? [job.task.sessionId] : []
    )
  )

  // Chats in line for a lock wait in Waiting, with those on background work.
  const locks = useLocks()

  const sessionsById = new Map(
    useSessionList().map((session) => [session.id, session])
  )

  // Quick chats are sessions too, run by a quick chat provider.
  const quickChatProviders = new Set(
    (useProviders() ?? []).flatMap((provider) =>
      provider.kind === "quick_chat" ? [provider.id] : []
    )
  )

  const isQuickChat = (session: Session) =>
    quickChatProviders.size > 0 && quickChatProviders.has(session.model.provider)

  const sorted = sortIntoSections(
    [...sessionsById.values()],
    labels,
    now,
    cleaningUp,
    isQuickChat,
    new Set(locks.flatMap((lock) => lock.queue.map((claim) => claim.sessionId)))
  )

  const filtering = isFiltering(filter)

  // The tags apply to every section, drafts included. A chat's
  // or draft's repos count as its tags.
  const passes = (session: Session) => {
    const label = labels.get(session.id)
    const tags = chatFilterTags(label, reposById)

    return shows(tags)
  }

  const passesDraft = (draft: Draft) => {
    const tags = draftFilterTags(draft, reposById)

    return shows(tags)
  }

  const sections = Object.fromEntries(
    (Object.keys(sorted) as Array<SectionId>).map((id) => [
      id,
      sorted[id].filter(passes),
    ])
  ) as unknown as Record<SectionId, ReadonlyArray<Session>>

  const allNewChatDrafts = [...(draftsById?.values() ?? [])]
    .filter((draft) => draft.sessionId === null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  // One-offs and due scheduled drafts are open drafts (which always need
  // attention, so hidden ones surface in Needs attention); future scheduled
  // drafts wait in Scheduled, soonest first.
  const openDrafts = allNewChatDrafts.filter(
    (draft) => draft.schedule === null || isDue(draft, now)
  )

  const drafts = openDrafts.filter(passesDraft)
  const hiddenDrafts = openDrafts.filter((draft) => !passesDraft(draft))

  const scheduled = allNewChatDrafts
    .filter(
      (draft) =>
        draft.schedule !== null && !isDue(draft, now) && passesDraft(draft)
    )
    .sort((a, b) => (dueAt(a) ?? 0) - (dueAt(b) ?? 0))

  // Needs attention: chats needing the user and open drafts that the filters
  // hide, so filtering never buries them. Pinned ones too; snoozed, future
  // scheduled and archived ones can wait. The chat last opened from Needs
  // attention stays on top while it's selected, even once read or replied to,
  // while the filters still hide it.
  const held = heldSession(
    needsAttentionHold,
    selectedId,
    [
      ...sorted.pinned,
      ...sorted.idle,
      ...sorted.working,
      ...sorted.waiting,
    ].filter((session) => !passes(session))
  )

  const attentionSessions = [...sorted.pinned, ...sorted.idle].filter(
    (session) =>
      session !== held &&
      !passes(session) &&
      needsAttention(session, labels.get(session.id))
  )

  const attentionItems = orderAttention({
    held,
    sessions: attentionSessions,
    drafts: hiddenDrafts,
    labels,
    now,
  })

  const replyDrafts = new Set(
    [...(draftsById?.values() ?? [])].flatMap((draft) =>
      draft.sessionId === null ? [] : [draft.sessionId]
    )
  )

  // Each section's rows by id: sessions' or drafts' ids in display order.
  const rows = (id: SectionId): ReadonlyArray<string> =>
    id === "attention"
      ? attentionItems.map((item) =>
          item.kind === "session" ? item.session.id : item.draft.id
        )
      : id === "drafts"
        ? drafts.map((draft) => draft.id)
        : id === "scheduled"
          ? scheduled.map((draft) => draft.id)
          : // Cleaning up lists jobs, which aren't selected like chats.
            id === "cleanup"
            ? []
            : sections[id].map((session) => session.id)

  const selected: string | null = selectedId ?? selectedDraftId
  const { collapsed, setCollapsed, toggle } = useCollapsedSections()
  const connection = useSessionsConnection()

  const shown = SECTIONS.filter(
    ({ id }) =>
      id === "idle" ||
      rows(id).length > 0 ||
      (id === "cleanup" && jobs.length > 0)
  )

  const bottomSection = shown.find(
    ({ id }) =>
      id === "waiting" ||
      id === "snoozed" ||
      id === "scheduled" ||
      id === "cleanup" ||
      id === "archived"
  )?.id

  const sectionOf = (id: string | null) =>
    shown.find((section) => id !== null && rows(section.id).includes(id))?.id ??
    null

  // A collapsed section shows as open while one of its rows is selected, and
  // Cleaning up while a cleanup is stuck, so the user sees it needs them.
  const selectedSection = sectionOf(selected)

  const cleanupStuck = jobs.some((job) => job.state === "failed")

  const isOpen = (id: SectionId) =>
    !collapsed.has(id) ||
    id === selectedSection ||
    (id === "cleanup" && cleanupStuck)

  // Selecting a chat in Needs attention holds it on top, so reading or
  // replying to it doesn't whisk it away — whether opened by click, mod+y,
  // or moving off a chat being archived or snoozed.
  const select = (id: string | null) => {
    if (id === null) {
      setNeedsAttentionHold(null)
      return onSelect(null)
    }

    if (id.startsWith("draft:")) {
      setNeedsAttentionHold(null)
      return onSelectDraft(id)
    }

    const sessionId = id as SessionId
    setNeedsAttentionHold(
      rows("attention").includes(sessionId) ? sessionId : null
    )

    onSelect(sessionId)
  }

  // The section last collapsed out from under the selected chat, and the
  // chat it deselected, so mod+l opens it again and goes back to that chat.
  const lastCollapsed = useRef<{ section: SectionId; chat: string } | null>(
    null
  )

  // Collapsing the section that holds the selected chat closes it for real:
  // the chat is deselected, leaving a new chat, so nothing holds it open.
  // By click or by mod+l, the next mod+l undoes it.
  const toggleSection = (id: SectionId) => {
    if (id !== selectedSection || !selected) return toggle(id)
    lastCollapsed.current = { section: id, chat: selected }
    setCollapsed(id, true)
    select(null)
  }

  const toggleCurrentSection = () => {
    if (selectedSection) return toggleSection(selectedSection)

    const last = lastCollapsed.current
    if (!last) return
    lastCollapsed.current = null
    setCollapsed(last.section, false)
    if (rows(last.section).includes(last.chat)) select(last.chat)
  }

  // The sections the selection moves through, and their chats in order.
  // The keys count a collapsed section held open by its selected chat as
  // open; starting afresh doesn't, as that chat may be leaving the list.
  const navigable = (open: (id: SectionId) => boolean = isOpen) =>
    navigableSections(
      shown.map(({ id }) => ({ id, rows: rows(id), open: open(id) }))
    )

  const listed = (open?: (id: SectionId) => boolean) =>
    navigable(open).flatMap((section) => section.rows)

  // A new tag filter is a new list: the selection starts afresh in it,
  // rather than staying on a chat the filter may hide.
  const filterKey = JSON.stringify(filter)
  const previousFilterKey = useRef<string | null>(null)

  const restartSelection = () => {
    select(nav.getHead(listed((id) => !collapsed.has(id))) ?? null)
  }

  const latestRestart = useRef(restartSelection)
  useLayoutEffect(() => {
    latestRestart.current = restartSelection
  })

  // From once data loads: the filter only takes in its tags once
  // they're known, which isn't the user changing it.
  useEffect(() => {
    if (!tagsLoaded || filterKey === previousFilterKey.current) return
    const changed = previousFilterKey.current !== null
    previousFilterKey.current = filterKey
    if (changed) latestRestart.current()
  }, [filterKey, tagsLoaded])

  // The chat it opens puts the cursor in its message box.
  function selectByKey(id: string) {
    if (id === selected) focusChat()
    else select(id)
  }

  const archive = (id: SessionId, archived: boolean) => {
    if (connection) void callSessions(connection.app.archive({ id, archived }))
  }

  // Before the selected chat or draft goes away (with others in `leaving`),
  // moves the selection to the next chat down (or up from the last) that
  // stays, outside the bottom sections, or to a new chat; so the Snoozed,
  // Scheduled, Archived and Cleaning up sections never open to show it.
  const selectNextOutside = (leaving: ReadonlySet<string>) => {
    if (!selected || !leaving.has(selected)) return

    const ids = shown
      .filter(
        (section) =>
          section.id !== "snoozed" &&
          section.id !== "scheduled" &&
          section.id !== "archived" &&
          section.id !== "cleanup"
      )
      .flatMap((section) => rows(section.id))

    const index = ids.indexOf(selected)
    const staying = (id: string) => !leaving.has(id)

    const next =
      ids.slice(index + 1).find(staying) ??
      ids.slice(0, Math.max(index, 0)).findLast(staying) ??
      null

    if (next) selectByKey(next)
    else select(null)
  }

  const selectNextFrom = (id: string) => selectNextOutside(new Set([id]))

  // Archiving can be undone; redo archives again the same way.
  const recordUndo = useSetAtom(recordUndoAtom)

  const archiveSession = (id: SessionId) => {
    if (!connection) return
    selectNextFrom(id)
    archive(id, true)
    recordUndo({ eventType: "chat.archived", details: { sessionId: id } })
  }

  const pinSession = usePinSession()
  usePinUndo()

  useUndoHandler("chat.archived", {
    undo: ({ details }) => {
      archive(details.sessionId, false)
      select(details.sessionId)
    },
    redo: ({ details }) => archiveSession(details.sessionId),
  })

  // Snoozing can be undone too; redo snoozes again the same way.
  const snoozeSession = (id: SessionId, until: Date, note = "") => {
    if (!connection) return
    const current = labels.get(id)
    selectNextFrom(id)
    void callSessions(
      connection.app.snooze({ id, until: until.toISOString(), note })
    )

    recordUndo({
      eventType: "chat.snoozed",
      details: {
        sessionId: id,
        until: until.toISOString(),
        note,
        previousUntil: isSnoozed(current, Date.now())
          ? (current?.snoozedUntil ?? null)
          : null,
        previousNote: current?.snoozeNote ?? "",
      },
    })
  }

  useSnoozeUndo({ snoozeSession, select })

  // Right-clicking a section's heading acts on every chat it shows.
  const sectionActionsOf = useSectionActions(selectNextOutside)
  const confirmDeleteArchived = useSetAtom(deleteArchivedChatsAtom)

  const runSectionAction = (id: SectionId, action: SectionAction) => {
    const ids = sections[id].map((session) => session.id)
    if (action === "unpin_all") sectionActionsOf.unpinAll(ids)
    else if (action === "stop_all") sectionActionsOf.stopAll(sections[id])
    else if (action === "archive_all") sectionActionsOf.archiveAll(ids)
    else confirmDeleteArchived(true)
  }

  const deleteDraft = (id: string) => {
    selectNextFrom(id)
    removeDraft(id)
  }

  // The header's archive and snooze buttons move chats the same way.
  const setMoveSession = useSetAtom(moveSessionAtom)
  const latestMove = useRef({ archiveSession, snoozeSession })
  useLayoutEffect(() => {
    latestMove.current = { archiveSession, snoozeSession }
  })

  useEffect(() => {
    setMoveSession({
      archive: (id) => latestMove.current.archiveSession(id),
      snooze: (id, until, note) =>
        latestMove.current.snoozeSession(id, until, note),
    })

    return () => setMoveSession(null)
  }, [setMoveSession])

  const editTags = useSetAtom(tagEditorAtom)
  const openSnoozeDialog = useSetAtom(snoozeDialogAtom)
  const duplicate = useDuplicateChat(onSelectDraft)
  const setRenaming = useSetAtom(renameAtom)

  // Opens the chat, if it isn't already, with its title ready to edit.
  const rename = (id: SessionId) => {
    if (id !== selectedId) select(id)
    setRenaming(id)
  }

  const editNotes = useSetAtom(notesEditorAtom)

  useSidebarShortcuts({
    stepChat: (step) => {
      const next = (step === 1 ? nav.getNext : nav.getPrev)(
        listed(),
        selected,
        { cycle: true }
      )

      if (next) selectByKey(next)
    },
    // The first item needing attention other than the selected one, open or
    // collapsed.
    nextAttention: () => {
      const next = rows("attention").find((id) => id !== selected)
      if (next) selectByKey(next)
    },
    jumpChat: (end) => {
      const target = (end === "first" ? nav.getHead : nav.getTail)(listed())
      if (target) selectByKey(target)
    },
    stepSection: (step) => {
      const target = (step === 1 ? nav.getNext : nav.getPrev)(
        navigable().map(({ id }) => id),
        sectionOf(selected),
        { cycle: true }
      )

      const first = target ? rows(target)[0] : undefined
      if (first) selectByKey(first)
    },
    toggleSection: toggleCurrentSection,
    pin: () => {
      if (selectedId)
        pinSession(selectedId, labels.get(selectedId)?.pinnedAt == null)
    },
    snooze: () => {
      if (selectedId) openSnoozeDialog(selectedId)
    },
    duplicate: () => {
      if (selectedId) duplicate(selectedId)
    },
    // Like clicking the tag with that number: just it, or none if it's the
    // only one picked.
    filterByTagNumber: (number) => {
      const tag = allTags[number - 1]
      if (tag)
        setTagFilter((current) => ({
          ...current,
          ...clickTag(current, tag, "only"),
        }))
    },
    rename: () => {
      if (selectedId) rename(selectedId)
    },
    editNotes: () => {
      if (selectedId) editNotes(selectedId)
    },
    editTags: () => {
      if (selectedId) editTags(selectedId)
    },
    // Archives the selected chat, or brings an archived one back. A selected
    // draft is deleted instead.
    archive: () => {
      if (selectedDraftId) return deleteDraft(selectedDraftId)
      if (!selectedId) return
      if (labels.get(selectedId)?.archived) archive(selectedId, false)
      else archiveSession(selectedId)
    },
  })

  // Keeps the selected chat in view.
  useEffect(() => {
    if (selected)
      document
        .querySelector(`[data-session-id="${selected}"]`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selected])

  const pinDrag = usePinDrag(sections.pinned, labels)

  const renderRow = (
    session: Session,
    row: Pick<ComponentProps<typeof SessionRow>, "onSelect" | "drag">
  ) => (
    <SessionRow
      key={session.id}
      {...row}
      session={session}
      quickChat={isQuickChat(session)}
      hasDraft={replyDrafts.has(session.id)}
      onArchive={() => archiveSession(session.id)}
      onSnooze={(until) => snoozeSession(session.id, until)}
      onRename={() => rename(session.id)}
      onDuplicate={() => duplicate(session.id)}
      labels={labels.get(session.id)}
      repos={sessionRowRepos(labels.get(session.id), reposById)}
      now={now}
      selected={session.id === selectedId}
    />
  )

  const renderDraftRow = (
    draft: Draft,
    options: { dueLabel?: string | null; showDraftIcon?: boolean } = {}
  ) => (
    <DraftRow
      key={draft.id}
      draft={draft}
      quickChat={!!draft.model && quickChatProviders.has(draft.model.provider)}
      repos={draftRowRepos(draft, reposById)}
      selected={draft.id === selectedDraftId}
      due={isDue(draft, now)}
      dueLabel={options.dueLabel ?? null}
      showDraftIcon={options.showDraftIcon ?? false}
      onSelect={() => select(draft.id)}
      // Deleting the open draft leaves a fresh new chat.
      onDeleted={() => {
        if (draft.id === selectedDraftId) select(null)
      }}
    />
  )

  const renderSection = ({ id, title }: { id: SectionId; title: string }) => (
    <SidebarSection
      key={id}
      // Snoozed, cleaning up and archived sit at the bottom, out of the way.
      className={id === bottomSection ? "mt-auto" : ""}
      title={title}
      count={id === "cleanup" ? jobs.length : rows(id).length}
      // A pinned chat that needs attention stays in Pinned; its heading says
      // so. So does Cleaning up's while a cleanup is stuck.
      alert={
        (id === "pinned" &&
          sections.pinned.some((session) =>
            needsAttention(session, labels.get(session.id))
          )) ||
        (id === "cleanup" && cleanupStuck) ||
        (id === "drafts" && drafts.some((draft) => isDue(draft, now)))
      }
      collapsed={!isOpen(id)}
      onToggle={() => toggleSection(id)}
      menu={
        sectionActions(id).length > 0 ? (
          <SectionMenuItems
            actions={sectionActions(id)}
            onRun={(action) => runSectionAction(id, action)}
          />
        ) : null
      }
    >
      {id === "drafts" || id === "scheduled"
        ? (id === "drafts" ? drafts : scheduled).map((draft) =>
            renderDraftRow(draft, {
              dueLabel:
                id === "scheduled" && dueAt(draft) !== null
                  ? formatWake(
                      new Date(dueAt(draft)!).toISOString(),
                      new Date(now)
                    )
                  : null,
            })
          )
        : null}
      {id === "cleanup"
        ? jobs.map((job) => (
            <JobRow
              key={job.id}
              job={job}
              title={jobTitle(job, sessionsById)}
              onOpen={() => openJob(job)}
            />
          ))
        : null}
      {(id === "cleanup" ? [] : sections[id]).map((session) =>
        renderRow(session, {
          onSelect: () => select(session.id),
          // Only pinned chats are in an order of the user's choosing.
          ...(id === "pinned"
            ? {
                drag: {
                  props: pinDrag.rowProps(session.id),
                  edge:
                    pinDrag.drop?.id === session.id ? pinDrag.drop.edge : null,
                  dragged: pinDrag.dragging === session.id,
                },
              }
            : {}),
        })
      )}
    </SidebarSection>
  )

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
      <SidebarContent className="gap-0 overflow-hidden">
        {/* Above the filters, which it isn't subject to. */}
        {rows("attention").length > 0 ? (
          <AttentionBlock
            count={rows("attention").length}
            collapsed={!isOpen("attention")}
            onToggle={() => toggleSection("attention")}
          >
            {attentionItems.map((item) =>
              item.kind === "session"
                ? renderRow(item.session, {
                    onSelect: () => select(item.session.id),
                  })
                : renderDraftRow(item.draft, { showDraftIcon: true })
            )}
          </AttentionBlock>
        ) : null}
        <SidebarFilters
          tags={allTags}
          counts={tagCounts}
          pinned={pinnedTags}
          repos={repoTags}
          filtering={filtering}
        />
        <ScrollArea className="min-h-0 flex-1">
          {/* At least as tall as the sidebar, so archived can sit at its
              bottom; when the sections outgrow it, they all scroll together. */}
          <div className="flex min-h-full flex-col">
            {shown.filter(({ id }) => id !== "attention").map(renderSection)}
          </div>
        </ScrollArea>
      </SidebarContent>
    </Sidebar>
  )
}

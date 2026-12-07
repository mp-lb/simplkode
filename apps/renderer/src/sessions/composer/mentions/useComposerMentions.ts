import type { ProviderId } from "@mp-lb/simplkode-sessions"
import { useId, useMemo, useState, type KeyboardEvent } from "react"
import { detectMentionTrigger } from "./detectMentionTrigger"
import { filterMentionItems } from "./filterMentionItems"
import { formatMentionInsertion } from "./formatMentionInsertion"
import type { MentionFolder } from "./MentionFolder"
import type { MentionItem } from "./MentionItem"
import { replaceMentionRange } from "./replaceMentionRange"
import { useFileSearch } from "./useFileSearch"
import { useMentionTrigger } from "./useMentionTrigger"
import { useProviderCommands } from "./useProviderCommands"

export type ComposerMentionsConfig = {
  readonly providerId: ProviderId | null
  readonly folders: ReadonlyArray<MentionFolder>
}

const EMPTY_FOLDERS: ReadonlyArray<MentionFolder> = []

/**
 * Coordinates `$` skills, `/` commands, and `@` file mentions for a
 * MessageComposer: trigger tracking, data fetching, keyboard navigation, and
 * text insertion.
 */
export function useComposerMentions(input: {
  readonly config: ComposerMentionsConfig | undefined
  readonly disabled: boolean
  readonly text: string
  readonly onApply: (text: string, cursor: number) => void
}) {
  const { config, disabled, text, onApply } = input
  const enabled = config !== undefined && !disabled
  const listId = useId()
  const { trigger, onEdit, onCaretMove, dismiss, clear } = useMentionTrigger()
  const [highlightedId, setHighlightedId] = useState<string | null>(null)

  const folders = config?.folders ?? EMPTY_FOLDERS

  const folderPaths = useMemo(
    () => folders.map((folder) => folder.path),
    [folders]
  )

  const commands = useProviderCommands(
    enabled ? (config?.providerId ?? null) : null,
    folderPaths
  )

  const fileSearch = useFileSearch({
    active: enabled && trigger?.kind === "file",
    folders: folderPaths,
    query: trigger?.kind === "file" ? trigger.query : "",
  })

  const activeTrigger = enabled ? trigger : null

  const items = useMemo(
    () =>
      filterMentionItems({
        trigger: activeTrigger,
        skills: commands.skills,
        slashCommands: commands.slashCommands,
        files: fileSearch.matches,
        folders,
      }),
    [
      activeTrigger,
      commands.skills,
      commands.slashCommands,
      fileSearch.matches,
      folders,
    ]
  )

  const activeItemId =
    items.find((item) => item.id === highlightedId)?.id ?? items[0]?.id ?? null

  const activeItem = items.find((item) => item.id === activeItemId) ?? null

  const loading =
    activeTrigger?.kind === "file" ? fileSearch.loading : commands.loading

  const selectItem = (item: MentionItem) => {
    if (!activeTrigger) return
    const insertion = formatMentionInsertion(item)

    const replaced = replaceMentionRange(
      text,
      activeTrigger.rangeStart,
      activeTrigger.rangeEnd,
      insertion
    )

    clear()
    setHighlightedId(null)
    onApply(replaced.text, replaced.cursor)
  }

  const moveHighlight = (delta: number) => {
    if (items.length === 0) return
    const currentIndex = items.findIndex((item) => item.id === activeItemId)
    const base = currentIndex >= 0 ? currentIndex : 0
    const nextIndex = (base + delta + items.length) % items.length
    setHighlightedId(items[nextIndex]?.id ?? null)
  }

  /** Returns true when the mention menu handled the key event. */
  const handleKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>
  ): boolean => {
    if (!activeTrigger) return false

    if (event.key === "Escape") {
      event.preventDefault()
      dismiss()
      return true
    }

    if (items.length === 0) return false

    if (event.key === "ArrowDown") {
      event.preventDefault()
      moveHighlight(1)
      return true
    }

    if (event.key === "ArrowUp") {
      event.preventDefault()
      moveHighlight(-1)
      return true
    }

    if (
      (event.key === "Enter" || event.key === "Tab") &&
      !event.shiftKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      activeItem
    ) {
      event.preventDefault()
      selectItem(activeItem)
      return true
    }

    return false
  }

  const syncAfterEdit = (nextText: string, cursor: number | null) => {
    if (!enabled) {
      clear()
      return
    }

    onEdit(detectMentionTrigger(nextText, cursor ?? nextText.length))
  }

  const syncCaret = (currentText: string, cursor: number | null) => {
    if (!enabled || cursor === null) return
    onCaretMove(detectMentionTrigger(currentText, cursor))
  }

  return {
    listId,
    open: activeTrigger !== null,
    triggerKind: activeTrigger?.kind ?? null,
    items,
    activeItemId,
    loading,
    hasFolders: folders.length > 0,
    setHighlightedId,
    selectItem,
    handleKeyDown,
    syncAfterEdit,
    syncCaret,
    clear,
  }
}

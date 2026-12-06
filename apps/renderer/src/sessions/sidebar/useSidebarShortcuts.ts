import { useShortcut } from "../../shortcuts/useShortcut"

// Not behind a dialog (its own keys come first), nor while quick chats
// hide the chats, which would change a chat out of sight.
const notInDialog = {
  ignoreEventWhen: () =>
    document.querySelector('[data-slot="dialog-content"]') !== null ||
    document.querySelector('[data-screen="agents"][hidden]') !== null,
}

/**
 * The chats' shortcuts: moving between chats and sections, jumping to the
 * first or last chat or to one needing attention,
 * collapsing or expanding the selected chat's section, archiving,
 * pinning, snoozing, tagging or duplicating the selected chat, and cycling or picking the tag filter. Each takes a modifier, so they work
 * while typing in the message box.
 */
export function useSidebarShortcuts(actions: {
  stepChat: (step: 1 | -1) => void
  jumpChat: (end: "first" | "last") => void
  nextAttention: () => void
  stepSection: (step: 1 | -1) => void
  toggleSection: () => void
  archive: () => void
  pin: () => void
  /** Opens the snooze menu, or closes it when it's open. */
  snooze: () => void
  duplicate: () => void
  editTags: () => void
  rename: () => void
  editNotes: () => void
  cycleTagFilter: (step: 1 | -1) => void
  /** Filters by the tag with this number (1 to 9) in the filter. */
  filterByTagNumber: (number: number) => void
}) {
  useShortcut("nextChat", () => actions.stepChat(1), notInDialog)
  useShortcut("previousChat", () => actions.stepChat(-1), notInDialog)
  useShortcut("nextAttention", actions.nextAttention, notInDialog)
  useShortcut("firstChat", () => actions.jumpChat("first"), notInDialog)
  useShortcut("lastChat", () => actions.jumpChat("last"), notInDialog)
  useShortcut("nextSection", () => actions.stepSection(1), notInDialog)
  useShortcut("previousSection", () => actions.stepSection(-1), notInDialog)
  useShortcut("toggleSection", actions.toggleSection, notInDialog)
  useShortcut("archiveChat", actions.archive, notInDialog)
  useShortcut("pinChat", actions.pin, notInDialog)
  useShortcut("snoozeChat", actions.snooze, notInDialog)
  useShortcut("duplicateChat", actions.duplicate, notInDialog)
  useShortcut("tagChat", actions.editTags, notInDialog)
  useShortcut("renameChat", actions.rename, notInDialog)
  useShortcut("notesChat", actions.editNotes, notInDialog)
  useShortcut("cycleTagFilter", () => actions.cycleTagFilter(1), notInDialog)
  useShortcut(
    "cycleTagFilterBack",
    () => actions.cycleTagFilter(-1),
    notInDialog
  )

  useShortcut(
    "filterByTagNumber",
    // By the key's place, so it's the same on any keyboard layout.
    (event) =>
      actions.filterByTagNumber(Number(event.code.replace("Digit", ""))),
    notInDialog
  )
}

import { useShortcut } from "../../shortcuts/useShortcut"

// Not behind a dialog: its own keys come first.
const notInDialog = {
  ignoreEventWhen: () =>
    document.querySelector('[data-slot="dialog-content"]') !== null,
}

/**
 * The chats' shortcuts: moving between chats and sections, and archiving,
 * pinning or tagging the selected chat. Each takes a modifier, so they work
 * while typing in the message box.
 */
export function useSidebarShortcuts(actions: {
  stepChat: (step: 1 | -1) => void
  stepSection: (step: 1 | -1) => void
  archive: () => void
  pin: () => void
  editTags: () => void
}) {
  useShortcut("nextChat", () => actions.stepChat(1), notInDialog)
  useShortcut("previousChat", () => actions.stepChat(-1), notInDialog)
  useShortcut("nextSection", () => actions.stepSection(1), notInDialog)
  useShortcut("previousSection", () => actions.stepSection(-1), notInDialog)
  useShortcut("archiveChat", actions.archive, notInDialog)
  useShortcut("pinChat", actions.pin, notInDialog)
  useShortcut("tagChat", actions.editTags, notInDialog)
}

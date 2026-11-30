import { focusChat } from "../../shortcuts/focusChat"
import { useShortcut } from "../../shortcuts/useShortcut"

/**
 * Whether the sidebar has the keyboard: focus is in it, or nowhere. When the
 * chat doesn't have focus, the sidebar does.
 */
const sidebarHasKeys = () => {
  const active = document.activeElement

  return (
    active === null ||
    active === document.body ||
    active.closest('[data-focus-area="sidebar"]') !== null
  )
}

const notForSidebar = { ignoreEventWhen: () => !sidebarHasKeys() }

/**
 * The sidebar's own shortcuts: moving between chats and sections, archiving
 * a chat, editing its tags, and going to the chat. They work while focus is in the sidebar or
 * nowhere, and act on the selected chat.
 */
export function useSidebarShortcuts(actions: {
  stepChat: (step: 1 | -1) => void
  stepSection: (step: 1 | -1) => void
  archive: () => void
  pin: () => void
  editTags: () => void
}) {
  useShortcut("nextChat", () => actions.stepChat(1), notForSidebar)
  useShortcut("previousChat", () => actions.stepChat(-1), notForSidebar)
  useShortcut("nextSection", () => actions.stepSection(1), notForSidebar)
  useShortcut("previousSection", () => actions.stepSection(-1), notForSidebar)
  useShortcut("archiveChat", actions.archive, notForSidebar)
  useShortcut("pinChat", actions.pin, notForSidebar)
  useShortcut("tagChat", actions.editTags, notForSidebar)
  useShortcut("openChat", focusChat, {
    // Section headings and menus open with Enter themselves.
    ignoreEventWhen: (event) =>
      !sidebarHasKeys() ||
      (event.target instanceof Element &&
        event.target.hasAttribute("aria-expanded")),
  })
}

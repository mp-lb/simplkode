import { useCallback } from "react"
import { focusChat } from "../../shortcuts/focusChat"
import { useShortcut } from "../../shortcuts/useShortcut"

/**
 * The sidebar's own shortcuts: moving between chats and sections, and going
 * to the chat. Give the returned ref to the sidebar; they fire while it has
 * focus.
 */
export function useSidebarShortcuts(actions: {
  stepChat: (step: 1 | -1) => void
  stepSection: (step: 1 | -1) => void
}) {
  const next = useShortcut<HTMLDivElement>("nextChat", () =>
    actions.stepChat(1)
  )

  const previous = useShortcut<HTMLDivElement>("previousChat", () =>
    actions.stepChat(-1)
  )

  const nextSection = useShortcut<HTMLDivElement>("nextSection", () =>
    actions.stepSection(1)
  )

  const previousSection = useShortcut<HTMLDivElement>("previousSection", () =>
    actions.stepSection(-1)
  )

  const open = useShortcut<HTMLDivElement>("openChat", focusChat, {
    // Section headings and menus open with Enter themselves.
    ignoreEventWhen: (event) =>
      event.target instanceof Element &&
      event.target.hasAttribute("aria-expanded"),
  })

  // One element takes every shortcut's ref.
  return useCallback(
    (element: HTMLDivElement | null) => {
      for (const ref of [next, previous, nextSection, previousSection, open])
        ref(element)
    },
    [next, previous, nextSection, previousSection, open]
  )
}

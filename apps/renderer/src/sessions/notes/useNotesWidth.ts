import { useRef, useState } from "react"
import type { Layout, LayoutChangedMeta } from "react-resizable-panels"

const key = "simplkode.notes.width"

const readWidth = () => {
  try {
    const width = Number(localStorage.getItem(key))
    if (Number.isFinite(width) && width >= 180) return width
  } catch {
    // Use the default when storage is unavailable.
  }

  return 260
}

export const useNotesWidth = (stacked: boolean) => {
  const [width, setWidth] = useState(readWidth)
  const notesRef = useRef<HTMLDivElement>(null)
  const conversationRef = useRef<HTMLDivElement>(null)

  const saveWidth = (
    layout: Layout,
    { isUserInteraction }: LayoutChangedMeta
  ) => {
    if (stacked || !isUserInteraction || layout.notes === undefined) return
    const notes = notesRef.current
    const conversation = conversationRef.current
    if (!notes || !conversation) return

    // The individual DOM widths still reflect the previous layout.
    const total =
      notes.getBoundingClientRect().width +
      conversation.getBoundingClientRect().width

    const nextWidth = Math.round((total * layout.notes) / 100)
    if (nextWidth < 180) return
    setWidth(nextWidth)

    try {
      localStorage.setItem(key, String(nextWidth))
    } catch {
      // Resizing still works when storage is unavailable.
    }
  }

  return { notesRef, conversationRef, width, saveWidth }
}

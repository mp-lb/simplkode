import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom } from "jotai"
import { type ReactNode, useLayoutEffect, useRef, useState } from "react"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { notesEditorAtom } from "./notesEditorAtom"
import { useNotesVisibility } from "./useNotesVisibility"
import { useNotesWidth } from "./useNotesWidth"
import { SessionNotes } from "./SessionNotes"

/** Keep the chat mounted when toggling notes, including its draft and scroll position. */
export const NotesLayout = ({
  id,
  children,
}: {
  id: SessionId | null
  children: ReactNode
}) => {
  const { shown, setShown, setTemporary, hasNotes } = useNotesVisibility(id)
  const [editing, setEditing] = useAtom(notesEditorAtom)

  // The edit shortcut can open a closed panel.
  useLayoutEffect(() => {
    if (id && editing === id && !shown) setShown(true)
  }, [id, editing, shown, setShown])

  useLayoutEffect(() => {
    if (!id || hasNotes) return
    return () => setTemporary((open) => (open === id ? null : open))
  }, [id, hasNotes, setTemporary])

  useLayoutEffect(() => {
    if (!id) return
    return () => setEditing((current) => (current === id ? null : current))
  }, [id, setEditing])

  const container = useRef<HTMLDivElement>(null)
  const [stacked, setStacked] = useState(false)
  const { notesRef, conversationRef, width, saveWidth } = useNotesWidth(stacked)

  // A phone or a chat sharing the window with a subagent may be too narrow
  // for two columns, even when the window itself is wide.
  useLayoutEffect(() => {
    const element = container.current
    if (!element || !id) return
    const measure = () => setStacked(element.clientWidth < 640)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [id])

  if (!id) return children

  const notes = shown && (
    <ResizablePanel
      id="notes"
      elementRef={notesRef}
      defaultSize={stacked ? 112 : width}
      minSize={stacked ? 64 : 180}
      maxSize="45%"
      groupResizeBehavior="preserve-pixel-size"
    >
      <SessionNotes key={id} id={id} />
    </ResizablePanel>
  )

  const handle = shown && <ResizableHandle aria-label="Resize notes" />

  return (
    <div ref={container} className="min-h-0 flex-1">
      <ResizablePanelGroup
        orientation={stacked ? "vertical" : "horizontal"}
        onLayoutChanged={saveWidth}
      >
        {stacked && notes}
        {stacked && handle}
        <ResizablePanel
          id="conversation"
          elementRef={conversationRef}
          className="flex min-h-0 min-w-0 flex-col"
        >
          {children}
        </ResizablePanel>
        {!stacked && handle}
        {!stacked && notes}
      </ResizablePanelGroup>
    </div>
  )
}

import { useSetAtom } from "jotai"
import { useEffect, useLayoutEffect, useRef } from "react"
import type { UndoEventType } from "./UndoEventType"
import type { UndoHandler } from "./UndoHandler"
import { undoHandlersAtom } from "./undoHandlersAtom"

/** Handles undo and redo of one event type while mounted, with the latest `handler`. */
export function useUndoHandler<T extends UndoEventType>(
  eventType: T,
  handler: UndoHandler<T>
) {
  const latest = useRef(handler)
  useLayoutEffect(() => {
    latest.current = handler
  })

  const setHandlers = useSetAtom(undoHandlersAtom)
  useEffect(() => {
    // The map holds every type's handler; this one only gets its own events.
    const current = () => latest.current as unknown as UndoHandler

    const stable: UndoHandler = {
      undo: (event) => current().undo(event),
      redo: (event) => current().redo(event),
    }

    setHandlers((handlers) => new Map(handlers).set(eventType, stable))

    return () =>
      setHandlers((handlers) => {
        if (handlers.get(eventType) !== stable) return handlers
        const next = new Map(handlers)
        next.delete(eventType)
        return next
      })
  }, [eventType, setHandlers])
}

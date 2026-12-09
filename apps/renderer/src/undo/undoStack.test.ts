import type { SessionId } from "@mp-lb/simplkode-sessions"
import { createStore } from "jotai"
import { describe, expect, it, vi } from "vitest"
import { recordUndoAtom } from "./recordUndoAtom"
import { redoAtom } from "./redoAtom"
import { undoAtom } from "./undoAtom"
import { undoHandlersAtom } from "./undoHandlersAtom"
import { undoStackAtom } from "./undoStackAtom"
import type { UndoEvent } from "./UndoEvent"

const archived = (id: string) =>
  ({
    eventType: "chat.archived",
    details: { sessionId: id as SessionId },
  }) as const

const ids = (store: ReturnType<typeof createStore>) => {
  const { past, future } = store.get(undoStackAtom)

  const idOf = (event: UndoEvent) =>
    "sessionId" in event.details ? event.details.sessionId : null

  return { past: past.map(idOf), future: future.map(idOf) }
}

// A store whose archive handler records again on redo, like the sidebar.
const setup = () => {
  const store = createStore()
  const undo = vi.fn()

  const redo = vi.fn((event) =>
    store.set(recordUndoAtom, archived(event.details.sessionId))
  )

  store.set(undoHandlersAtom, new Map([["chat.archived", { undo, redo }]]))
  return { store, undo, redo }
}

describe("undo stack", () => {
  it("records events in the event schema", () => {
    const { store } = setup()
    store.set(recordUndoAtom, archived("a"))
    const [event] = store.get(undoStackAtom).past
    expect(event).toMatchObject({ eventType: "chat.archived" })
    expect(event?.id).toEqual(expect.any(String))
    expect(Date.parse(event?.timestamp ?? "")).not.toBeNaN()
  })

  it("undoes the latest event, then redoes it", () => {
    const { store, undo, redo } = setup()
    store.set(recordUndoAtom, archived("a"))
    store.set(recordUndoAtom, archived("b"))

    store.set(undoAtom)
    expect(undo).toHaveBeenCalledWith(
      expect.objectContaining({ details: { sessionId: "b" } })
    )

    expect(ids(store)).toEqual({ past: ["a"], future: ["b"] })

    store.set(redoAtom)
    expect(redo).toHaveBeenCalledOnce()
    expect(ids(store)).toEqual({ past: ["a", "b"], future: [] })
  })

  it("keeps the rest of the redo stack through a redo", () => {
    const { store } = setup()
    store.set(recordUndoAtom, archived("a"))
    store.set(recordUndoAtom, archived("b"))
    store.set(undoAtom)
    store.set(undoAtom)

    store.set(redoAtom)
    expect(ids(store)).toEqual({ past: ["a"], future: ["b"] })
  })

  it("clears the redo stack on a new action", () => {
    const { store } = setup()
    store.set(recordUndoAtom, archived("a"))
    store.set(undoAtom)
    store.set(recordUndoAtom, archived("c"))
    expect(ids(store)).toEqual({ past: ["c"], future: [] })
  })

  it("does nothing without a handler or anything to undo", () => {
    const store = createStore()
    store.set(undoAtom)
    store.set(recordUndoAtom, archived("a"))
    store.set(undoAtom)
    store.set(redoAtom)
    expect(ids(store)).toEqual({ past: ["a"], future: [] })
  })
})

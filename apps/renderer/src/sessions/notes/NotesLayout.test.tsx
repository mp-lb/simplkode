import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import * as Effect from "effect/Effect"
import { createStore, Provider } from "jotai"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { SessionsConnection } from "../../server/SessionsConnection"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import { sessionsDataContext } from "../data/sessionsDataContext"
import { NotesLayout } from "./NotesLayout"
import { NotesToggle } from "./NotesToggle"
import { notesEditorAtom } from "./notesEditorAtom"

const chat = (
  store: ReturnType<typeof createStore>,
  name: string,
  notes: string
) => {
  const id = name as SessionId
  const labels = new Map([[id, { id, notes } as SessionLabels]])
  return (
    <Provider store={store}>
      <sessionsDataContext.Provider
        value={{ labels, sessions: null, repos: null, locks: null }}
      >
        <NotesToggle id={id} />
        <NotesLayout id={id}>
          <input aria-label="Draft" />
        </NotesLayout>
      </sessionsDataContext.Provider>
    </Provider>
  )
}

describe("Notes panel", () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it("follows label updates, preserves the composer and marks only hidden notes", () => {
    const store = createStore()
    const { rerender } = render(chat(store, "one", ""))
    const draft = screen.getByLabelText("Draft")
    const toggle = screen.getByRole("button", { name: "Notes" })
    expect(screen.queryByRole("complementary")).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByText("Add notes")).toBeTruthy()
    expect(screen.getByRole("separator", { name: "Resize notes" })).toBeTruthy()
    rerender(chat(store, "one", "🟩 **First**\n🟧 Second\n⏳ Third"))
    expect(screen.getByText("First").tagName).toBe("STRONG")
    expect(
      screen.getByRole("complementary").querySelectorAll("br")
    ).toHaveLength(2)

    expect(screen.queryByLabelText("Has notes")).toBeNull()

    fireEvent.click(toggle)
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(screen.getByLabelText("Has notes")).toBeTruthy()
    expect(localStorage.getItem("simplkode.notes.shown")).toBe("false")
    rerender(chat(store, "two", ""))
    expect(screen.queryByLabelText("Has notes")).toBeNull()
    expect(screen.queryByRole("complementary")).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByLabelText("Draft")).toBe(draft)
    expect(screen.getByText("Add notes")).toBeTruthy()
    expect(localStorage.getItem("simplkode.notes.shown")).toBe("false")
    rerender(chat(store, "one", "First"))
    expect(screen.queryByRole("complementary")).toBeNull()
    fireEvent.click(toggle)
    expect(localStorage.getItem("simplkode.notes.shown")).toBe("true")
  })

  it("starts empty notes closed on each visit even with a saved open preference", () => {
    localStorage.setItem("simplkode.notes.shown", "true")
    const store = createStore()
    const { rerender } = render(chat(store, "one", ""))
    const toggle = screen.getByRole("button", { name: "Notes" })
    expect(screen.queryByRole("complementary")).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByText("Add notes")).toBeTruthy()
    fireEvent.click(toggle)
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(localStorage.getItem("simplkode.notes.shown")).toBe("true")
    fireEvent.click(toggle)
    rerender(chat(store, "two", ""))
    expect(screen.queryByRole("complementary")).toBeNull()
    rerender(chat(store, "one", ""))
    expect(screen.queryByRole("complementary")).toBeNull()
    rerender(chat(store, "one", "First"))
    expect(screen.getByText("First")).toBeTruthy()
    rerender(chat(store, "one", ""))
    expect(screen.queryByRole("complementary")).toBeNull()
  })

  it("keeps editing until Save and supports clicking the note to edit again", () => {
    const setNotes = vi.fn(() => Effect.void)
    const connection = { app: { setNotes } } as unknown as SessionsConnection
    render(
      <sessionsConnectionContext.Provider value={connection}>
        {chat(createStore(), "one", "First")}
      </sessionsConnectionContext.Provider>
    )

    fireEvent.click(screen.getByRole("button", { name: "Edit" }))
    const editor = screen.getByRole("textbox", { name: "Notes" })
    fireEvent.change(editor, { target: { value: "Second" } })
    fireEvent.blur(editor)
    expect(setNotes).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(setNotes).toHaveBeenCalledWith({ id: "one", notes: "Second" })
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy()
    fireEvent.click(screen.getByText("First"))
    expect(screen.getByRole("textbox", { name: "Notes" })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Notes" }))
    expect(screen.queryByRole("complementary")).toBeNull()
  })

  it("edits empty notes without changing the hidden preference", () => {
    localStorage.setItem("simplkode.notes.shown", "false")
    const store = createStore()
    const { rerender } = render(chat(store, "one", ""))
    act(() => store.set(notesEditorAtom, "one" as SessionId))
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByText("Add notes")).toBeTruthy()
    rerender(chat(store, "one", "Saved"))
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(localStorage.getItem("simplkode.notes.shown")).toBe("false")
  })

  it("restores a collapsed panel and reveals it for the edit shortcut", () => {
    localStorage.setItem("simplkode.notes.shown", "false")
    const store = createStore()
    const { rerender } = render(chat(store, "one", "Old"))
    expect(screen.queryByRole("complementary")).toBeNull()
    act(() => store.set(notesEditorAtom, "one" as SessionId))
    const editor = screen.getByRole("textbox", { name: "Notes" })
    rerender(chat(store, "one", "Updated"))
    fireEvent.keyDown(editor, { key: "Escape" })
    expect(screen.getByText("Updated")).toBeTruthy()
  })

  it("remembers the right panel width even when opening empty notes", () => {
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1001)
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(
      function (this: HTMLElement) {
        if (this.id === "notes") return 260
        if (this.id === "conversation") return 740
        return this.hasAttribute("data-separator") ? 1 : 1001
      }
    )

    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(
      function (this: HTMLElement) {
        if (this.id === "notes") return 741
        return this.hasAttribute("data-separator") ? 740 : 0
      }
    )

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        return new DOMRect(this.offsetLeft, 0, this.offsetWidth, 800)
      }
    )

    const view = render(chat(createStore(), "one", "First"))
    const handle = screen.getByRole("separator", { name: "Resize notes" })
    const panel = document.getElementById("notes")
    expect(handle.getAttribute("aria-orientation")).toBe("vertical")
    expect(panel?.style.flexGrow).toBe("26")
    expect(handle.nextElementSibling).toBe(panel)
    fireEvent.keyDown(handle, { key: "ArrowLeft" })
    const size = Number(panel?.style.flexGrow)
    expect(size).toBeGreaterThan(26)
    expect(localStorage.getItem("simplkode.notes.width")).toBe(
      String(size * 10)
    )

    view.unmount()
    render(chat(createStore(), "two", ""))
    fireEvent.click(screen.getByRole("button", { name: "Notes" }))
    expect(Number(document.getElementById("notes")?.style.flexGrow)).toBe(size)
  })

  it("keeps Markdown list entries on separate lines", () => {
    render(chat(createStore(), "one", "- First\n- Second"))
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })
})

import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { NotesRow } from "./NotesRow"

const renderNotes = (notes: string, disabled = false) => {
  const onEditingChange = vi.fn()
  render(
    <NotesRow
      notes={notes}
      editing={false}
      disabled={disabled}
      onEditingChange={onEditingChange}
      onSave={vi.fn()}
    />
  )

  return onEditingChange
}

describe("NotesRow", () => {
  it("renders links to other apps' schemes, opened outside the app", () => {
    renderNotes("Browser tab group: [637l](agent-browser://637l)")
    const link = screen.getByRole("link", { name: "637l" })
    expect(link.getAttribute("href")).toBe("agent-browser://637l")
    expect(link.getAttribute("target")).toBe("_blank")
  })

  it("renders bold, italics and code", () => {
    renderNotes("**bold** _italic_ `code`")
    expect(screen.getByText("bold").tagName).toBe("STRONG")
    expect(screen.getByText("italic").tagName).toBe("EM")
    expect(screen.getByText("code").tagName).toBe("CODE")
  })

  it("drops unsafe links but keeps their text", () => {
    renderNotes("[run](javascript:alert(1)) [local](file:///etc/passwd)")
    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.getByText("run")).toBeTruthy()
    expect(screen.getByText("local")).toBeTruthy()
  })

  it("shows headings as plain text", () => {
    renderNotes("# Title")
    expect(screen.queryByRole("heading")).toBeNull()
    expect(screen.getByText("Title")).toBeTruthy()
  })

  it("edits on click, but not when a link is clicked", () => {
    const onEditingChange = renderNotes("See [docs](https://example.com)")
    fireEvent.click(screen.getByRole("link", { name: "docs" }))
    expect(onEditingChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: /See/ }))
    expect(onEditingChange).toHaveBeenCalledWith(true)
  })

  it("doesn't edit when disabled", () => {
    const onEditingChange = renderNotes("Locked", true)
    fireEvent.click(screen.getByText("Locked"))
    expect(onEditingChange).not.toHaveBeenCalled()
  })
})

it("styles line markers while preserving formatted content and links", () => {
  renderNotes(
    "Goal\n\n✓ Finished\n◉ **Checking**\n○ [Follow up](https://example.com)"
  )

  expect(screen.getByText("Done")).toBeTruthy()
  expect(screen.getByText("Active")).toBeTruthy()
  expect(screen.getByText("Outstanding")).toBeTruthy()
  expect(screen.getByText("Checking").tagName).toBe("STRONG")
  expect(screen.getByRole("link", { name: "Follow up" })).toBeTruthy()
})

it("leaves inline symbols, code and unspaced markers alone", () => {
  renderNotes("Keep ✓ this\n`◉ literal`\n○word")
  expect(screen.getByText(/Keep ✓ this/)).toBeTruthy()
  expect(screen.getByText("◉ literal").tagName).toBe("CODE")
  expect(screen.getByText(/○word/)).toBeTruthy()
})

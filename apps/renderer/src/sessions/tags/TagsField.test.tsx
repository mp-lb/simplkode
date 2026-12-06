import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { TagsField } from "./TagsField"

vi.mock("./useRankedTags", () => ({
  useRankedTags: () => ({
    tags: ["backend", "ui", "build"],
    counts: new Map([
      ["backend", 5],
      ["ui", 3],
      ["build", 3],
    ]),
  }),
}))

function Field({ onDone }: { onDone?: () => void }) {
  const [tags, setTags] = useState<ReadonlyArray<string>>([])

  return (
    <>
      <TagsField
        tags={tags}
        onChange={setTags}
        {...(onDone ? { onDone } : {})}
      />
      <output>{tags.join(",")}</output>
    </>
  )
}

const input = () => screen.getByRole("combobox")

const options = () =>
  screen.queryAllByRole("option").map((option) => option.textContent)

const enter = (text: string) => {
  fireEvent.change(input(), { target: { value: text } })
  fireEvent.keyDown(input(), { key: "Enter" })
}

describe("TagsField", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })

  afterEach(cleanup)

  it("offers tags most used first", () => {
    render(<Field />)
    expect(options()).toEqual(["backend5", "ui3", "build3"])
  })

  it("adds the best match, or a new tag, with type and Enter", () => {
    render(<Field />)
    enter("bu")
    enter("docs")
    expect(screen.getByRole("status")).toHaveTextContent("build,docs")
    expect(input()).toHaveValue("")
  })

  it("chooses another match with the arrow keys", () => {
    render(<Field />)
    fireEvent.change(input(), { target: { value: "b" } })
    fireEvent.keyDown(input(), { key: "ArrowDown" })
    fireEvent.keyDown(input(), { key: "Enter" })
    expect(screen.getByRole("status")).toHaveTextContent("build")
  })

  it("removes the last tag with Backspace and finishes with Enter", () => {
    const onDone = vi.fn()
    render(<Field onDone={onDone} />)
    enter("ui")
    enter("backend")
    fireEvent.keyDown(input(), { key: "Backspace" })
    expect(screen.getByRole("status")).toHaveTextContent("backend")
    fireEvent.keyDown(input(), { key: "Enter" })
    expect(onDone).toHaveBeenCalled()
  })
})

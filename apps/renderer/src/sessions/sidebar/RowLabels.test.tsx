import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RowLabels } from "./RowLabels"

// Every label and +N marker measures 40px; the row has room for 130px.
const measureLayout = () => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const width = this.className.includes("flex-1") ? 130 : 40
      return { width } as DOMRect
    }
  )
}

describe("RowLabels", () => {
  beforeEach(measureLayout)
  afterEach(() => vi.restoreAllMocks())

  it("hides the labels that don't fit behind +N", () => {
    render(<RowLabels repos={[]} tags={["a", "b", "c", "d"]} />)

    expect(screen.getByLabelText("2 more")).toBeTruthy()
  })

  it("survives losing labels it had measured", () => {
    const { rerender } = render(
      <RowLabels repos={[]} tags={["a", "b", "c", "d"]} />
    )

    rerender(<RowLabels repos={[]} tags={["a"]} />)

    expect(screen.queryByLabelText(/more/)).toBeNull()
  })
})

import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RowLabels } from "./RowLabels"

const device = {
  computer: {
    id: "desk",
    name: "Desk",
    state: { status: "online" },
    version: null,
    local: false,
    lastSeen: 0,
  },
  now: 1,
} as const

// Every label and +N marker measures 40px; the row has room for 130px.
const measureLayout = () => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const width = this.classList.contains("flex-1") ? 130 : 40
      return { width } as DOMRect
    }
  )
}

describe("RowLabels", () => {
  beforeEach(measureLayout)
  afterEach(() => vi.restoreAllMocks())

  it("shows No repos only when the second line is empty", () => {
    const { rerender } = render(<RowLabels repos={[]} tags={[]} />)
    expect(screen.getByText("No repos")).toBeInTheDocument()

    rerender(<RowLabels repos={[]} tags={["research"]} />)
    expect(screen.queryByText("No repos")).toBeNull()
  })

  it("shows Quick chat before tags in place of the repo label", () => {
    render(<RowLabels quickChat repos={[]} tags={["dev", "two", "three"]} />)
    expect(screen.queryByText("No repos")).toBeNull()
    expect(screen.getByLabelText("2 more").parentElement?.textContent).toBe(
      "Quick chatdev+2"
    )
  })

  it("hides the labels that don't fit behind +N", () => {
    render(<RowLabels repos={[]} tags={["a", "b", "c", "d"]} />)

    expect(screen.getByLabelText("2 more")).toBeTruthy()
  })

  it("fits the device before repos and counts both tags and locks in the remainder", () => {
    render(
      <RowLabels
        device={device}
        repos={[{ slug: "app", worktree: false }]}
        tags={["dev"]}
        locks={[{ lock: { name: "deploy" } as never, place: null }]}
      />
    )

    expect(screen.getByLabelText("2 more").parentElement?.textContent).toBe(
      "Deskapp+2"
    )
  })

  it("counts even a lone device when only the marker fits", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        return {
          width:
            this.classList.contains("flex-1") || this.textContent === "+1"
              ? 40
              : 100,
        } as DOMRect
      }
    )

    render(<RowLabels device={device} repos={[]} tags={[]} />)
    expect(screen.getByLabelText("1 more")).toBeInTheDocument()
  })

  it("survives losing labels it had measured", () => {
    const { rerender } = render(
      <RowLabels repos={[]} tags={["a", "b", "c", "d"]} />
    )

    rerender(<RowLabels repos={[]} tags={["a"]} />)

    expect(screen.queryByLabelText(/more/)).toBeNull()
  })
})

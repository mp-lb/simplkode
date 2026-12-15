import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { createStore, Provider, useAtomValue } from "jotai"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SidebarFilters } from "./SidebarFilters"
import { isFiltering, noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

vi.mock("../tags/usePinnedTags", () => ({
  usePinnedTags: () => [],
}))

const savePinnedTags = vi.fn()
vi.mock("../tags/useSavePinnedTags", () => ({
  useSavePinnedTags: () => savePinnedTags,
}))

function mockStripWidths(
  containerWidth: number,
  chipWidth = 60,
  overflowWidth = 28,
  gap = 4
) {
  Element.prototype.scrollIntoView = vi.fn()
  const realGetComputedStyle = window.getComputedStyle.bind(window)

  vi.spyOn(window, "getComputedStyle").mockImplementation(
    (element: Element, pseudoElement?: string | null) => {
      const style = realGetComputedStyle(element, pseudoElement)
      if (!element.hasAttribute("data-tag-filter-strip")) return style

      return new Proxy(style, {
        get(target, prop) {
          if (prop === "columnGap") return `${gap}px`
          const value = Reflect.get(target, prop, target)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
    }
  )

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.hasAttribute("data-tag-filter-strip")) {
        return { width: containerWidth } as DOMRect
      }

      if (this.getAttribute("aria-label") === "Clear filters") {
        return { width: 24 } as DOMRect
      }

      const measure = this.parentElement

      if (measure?.hasAttribute("data-tag-filter-measure")) {
        const index = Array.from(measure.children).indexOf(this)
        const half = measure.children.length / 2
        const width = index < half ? chipWidth : overflowWidth

        return { width } as DOMRect
      }

      return { width: 0 } as DOMRect
    }
  )
}

function renderPanel({
  tags = ["alpha", "beta", "gamma", "delta", "epsilon"],
  pinned = ["alpha", "beta", "gamma", "delta"],
  initialFilter = noTagFilter,
}: {
  tags?: ReadonlyArray<string>
  pinned?: ReadonlyArray<string>
  initialFilter?: typeof noTagFilter
} = {}) {
  const store = createStore()
  store.set(tagFilterAtom, initialFilter)

  const counts = new Map(tags.map((tag, index) => [tag, tags.length - index]))

  function Filters() {
    const filter = useAtomValue(tagFilterAtom)
    return (
      <SidebarFilters
        tags={tags}
        counts={counts}
        pinned={pinned}
        repos={new Set()}
        filtering={isFiltering(filter)}
      />
    )
  }

  const rendered = render(
    <Provider store={store}>
      <Filters />
    </Provider>
  )

  return { store, ...rendered }
}

describe("TagFilterPanel", () => {
  afterEach(() => {
    cleanup()
    savePinnedTags.mockReset()
    vi.restoreAllMocks()
  })

  it("fits as many chips as fit on one line and overflows the rest into +N", () => {
    // 3 chips (180) + 2 gaps (8) + gap (4) + +2 (28) = 220
    mockStripWidths(220)
    renderPanel()

    const strip = document.querySelector("[data-tag-filter-strip]")!
    expect(strip.className).toContain("flex-nowrap")

    expect(
      screen.getByRole("button", { name: /^alpha \(pinned\):/ })
    ).toBeTruthy()

    expect(
      screen.getByRole("button", { name: /^beta \(pinned\):/ })
    ).toBeTruthy()

    expect(
      screen.getByRole("button", { name: /^gamma \(pinned\):/ })
    ).toBeTruthy()

    expect(
      screen.queryByRole("button", { name: /^delta \(pinned\):/ })
    ).toBeNull()

    expect(screen.queryByRole("button", { name: /^epsilon:/ })).toBeNull()

    expect(screen.getByRole("button", { name: "2 more tags" })).toBeTruthy()
  })

  it("reserves the clear button and gap after +N, then reclaims both on clear", () => {
    // Three chips and +2 fit exactly at 220px, or 248px with Clear.
    mockStripWidths(247)
    renderPanel({ pinned: [] })
    fireEvent.click(screen.getByRole("button", { name: /^alpha:/ }))
    const clear = screen.getByRole("button", { name: "Clear filters" })
    const more = screen.getByRole("button", { name: "3 more tags" })
    expect(more.nextElementSibling).toBe(clear)
    fireEvent.click(clear)
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull()
    expect(screen.getByRole("button", { name: "2 more tags" })).toBeTruthy()
  })

  it("pulls a picked overflow tag onto the single line without wrapping", () => {
    mockStripWidths(248)
    renderPanel({
      initialFilter: { ...noTagFilter, included: ["epsilon"] },
    })

    const strip = document.querySelector("[data-tag-filter-strip]")!
    expect(strip.className).toContain("flex-nowrap")

    expect(
      screen.getByRole("button", { name: /^alpha \(pinned\):/ })
    ).toBeTruthy()

    expect(
      screen.getByRole("button", { name: /^beta \(pinned\):/ })
    ).toBeTruthy()

    expect(screen.getByRole("button", { name: /^epsilon: shown/ })).toBeTruthy()
    expect(
      screen.queryByRole("button", { name: /^gamma \(pinned\):/ })
    ).toBeNull()

    expect(screen.getByRole("button", { name: "2 more tags" })).toBeTruthy()
  })

  it("wraps when picked tags alone exceed one line and keeps optional tags in overflow", () => {
    // Three picked chips and +1 fit at 220px, but Clear needs another 28px.
    mockStripWidths(247)
    renderPanel({
      tags: ["alpha", "beta", "gamma", "delta"],
      pinned: ["alpha"],
      initialFilter: { ...noTagFilter, included: ["beta", "gamma", "delta"] },
    })

    const strip = document.querySelector("[data-tag-filter-strip]")!
    expect(strip.className).toContain("flex-wrap")

    expect(
      screen.queryByRole("button", { name: /^alpha \(pinned\):/ })
    ).toBeNull()

    expect(screen.getByRole("button", { name: /^beta: shown/ })).toBeTruthy()
    expect(screen.getByRole("button", { name: /^gamma: shown/ })).toBeTruthy()
    expect(screen.getByRole("button", { name: /^delta: shown/ })).toBeTruthy()
    expect(screen.getByRole("button", { name: "1 more tag" })).toBeTruthy()
  })

  it("shows pinned and unpinned tags in the switcher menu with pin/unpin controls", async () => {
    mockStripWidths(220)
    renderPanel()

    fireEvent.click(screen.getByRole("button", { name: "2 more tags" }))

    const dialog = await screen.findByPlaceholderText("Filter by tag")
    const menu = dialog.closest("[data-slot='popover-content']") as HTMLElement

    // All tags are listed in order, including pinned tags that overflowed.
    expect(
      within(menu).getByRole("button", { name: "Unpin delta" })
    ).toBeTruthy()

    expect(
      within(menu).getByRole("button", { name: "Pin epsilon" })
    ).toBeTruthy()

    fireEvent.click(within(menu).getByRole("button", { name: "Unpin delta" }))
    expect(savePinnedTags).toHaveBeenCalledWith(["alpha", "beta", "gamma"])
  })

  it("opens the switcher via mod+shift+f even when all tags fit on one line", async () => {
    mockStripWidths(500)

    const { store } = renderPanel({
      tags: ["frontend", "backend"],
      pinned: ["frontend"],
    })

    expect(screen.queryByRole("button", { name: /more tag/ })).toBeNull()

    fireEvent.keyDown(document, {
      key: "f",
      code: "KeyF",
      ctrlKey: true,
      shiftKey: true,
    })

    const input = await screen.findByPlaceholderText("Filter by tag")
    expect(input).toBeTruthy()

    const menu = input.closest("[data-slot='popover-content']") as HTMLElement
    fireEvent.click(within(menu).getByText("backend"))

    expect(store.get(tagFilterAtom).included).toEqual(["backend"])
  })
})

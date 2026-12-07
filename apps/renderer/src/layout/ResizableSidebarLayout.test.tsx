import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { afterEach, describe, expect, it, vi } from "vitest"
import { sidebarWidth } from "./sidebarWidth"

const STORAGE_KEY = "simplkode.sidebar.width"

const originalOffsetWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "offsetWidth"
)

const originalOffsetLeft = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "offsetLeft"
)

const rect = (left: number, width: number, height = 800): DOMRect =>
  ({
    x: left,
    y: 0,
    left,
    top: 0,
    width,
    height,
    right: left + width,
    bottom: height,
    toJSON: () => ({}),
  }) as DOMRect

function mockLayoutRects(groupWidth: number) {
  const half = groupWidth / 2

  const rectFor = (element: HTMLElement): DOMRect => {
    if (groupWidth === 0) return rect(0, 0, 0)
    if (element.id === "sidebar") return rect(0, half)
    if (element.hasAttribute("data-separator")) return rect(half, 1)
    if (element.id === "main") return rect(half + 1, groupWidth - half - 1)
    if (element.hasAttribute("data-group")) return rect(0, groupWidth)
    return rect(0, 0, 0)
  }

  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return rectFor(this).width
    },
  })

  Object.defineProperty(HTMLElement.prototype, "offsetLeft", {
    configurable: true,
    get(this: HTMLElement) {
      return rectFor(this).left
    },
  })

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return rectFor(this)
    }
  )
}

async function renderLayout() {
  vi.resetModules()

  const [{ ResizableSidebarLayout }, { sidebarWidthAtom }] = await Promise.all([
    import("./ResizableSidebarLayout"),
    import("./sidebarWidthAtom"),
  ])

  const store = createStore()

  const rendered = render(
    <Provider store={store}>
      <ResizableSidebarLayout sidebar={<div>Sidebar</div>}>
        <div>Main</div>
      </ResizableSidebarLayout>
    </Provider>
  )

  return { store, sidebarWidthAtom, ...rendered }
}

describe("ResizableSidebarLayout", () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.restoreAllMocks()

    if (originalOffsetWidth) {
      Object.defineProperty(
        HTMLElement.prototype,
        "offsetWidth",
        originalOffsetWidth
      )
    }

    if (originalOffsetLeft) {
      Object.defineProperty(
        HTMLElement.prototype,
        "offsetLeft",
        originalOffsetLeft
      )
    }
  })

  it("uses the Tailwind xs default width (320px) on first launch without writing storage", async () => {
    mockLayoutRects(1281)
    const { store, sidebarWidthAtom } = await renderLayout()
    const sidebar = document.getElementById("sidebar")

    expect(sidebarWidth.default).toBe(320)
    expect(sidebar?.style.flexGrow).toBe("25")
    expect(store.get(sidebarWidthAtom)).toBe(320)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it("does not save 50% width when mounted before the container has layout", async () => {
    mockLayoutRects(0)
    const { store, sidebarWidthAtom } = await renderLayout()

    expect(store.get(sidebarWidthAtom)).toBe(320)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it("persists keyboard resize from the new layout and resets on double-click", async () => {
    mockLayoutRects(1281)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(400))
    const { store, sidebarWidthAtom } = await renderLayout()
    const sidebar = document.getElementById("sidebar")

    expect(sidebar?.style.flexGrow).toBe("31.25")

    const handle = screen.getByRole("separator", { name: "Resize sidebar" })
    fireEvent.keyDown(handle, { key: "ArrowRight" })

    const resized = store.get(sidebarWidthAtom)
    expect(resized).toBeGreaterThan(400)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toBe(resized)

    fireEvent.doubleClick(handle)

    expect(sidebar?.style.flexGrow).toBe("25")
    expect(store.get(sidebarWidthAtom)).toBe(sidebarWidth.default)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toBe(
      sidebarWidth.default
    )
  })
})

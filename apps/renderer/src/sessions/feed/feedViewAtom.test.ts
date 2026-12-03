import { createStore } from "jotai"
import { afterEach, describe, expect, it, vi } from "vitest"

const load = async () => {
  vi.resetModules()
  const { feedViewAtom } = await import("./feedViewAtom")
  return createStore().get(feedViewAtom)
}

describe("feedViewAtom", () => {
  afterEach(() => localStorage.clear())

  it("shows the T3-like feed by default", async () => {
    expect(await load()).toBe("t3like")
  })

  it("keeps a stored debug view", async () => {
    localStorage.setItem("simplcode:feed-view", JSON.stringify("raw"))
    expect(await load()).toBe("raw")
  })

  it("falls back from a feed that no longer exists", async () => {
    localStorage.setItem("simplcode:feed-view", JSON.stringify("mvp"))
    expect(await load()).toBe("t3like")
  })
})

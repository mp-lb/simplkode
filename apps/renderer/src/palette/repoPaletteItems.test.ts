import type { Repo } from "@mp-lb/simplcode-app"
import { describe, expect, it, vi } from "vitest"
import { repoPaletteItems } from "./repoPaletteItems"

describe("repoPaletteItems", () => {
  it("lists repos by slug, showing a repo's chats when picked", () => {
    const showChats = vi.fn()

    const items = repoPaletteItems({
      repos: [{ id: "r1", slug: "berth" } as unknown as Repo],
      showChats,
    })

    expect(items.map((i) => [i.title, i.source])).toEqual([["berth", "repo"]])
    items[0]?.run()
    expect(showChats).toHaveBeenCalledWith("berth")
  })
})

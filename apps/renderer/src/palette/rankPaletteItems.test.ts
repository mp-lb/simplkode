import { Zap } from "lucide-react"
import { describe, expect, it } from "vitest"
import type { PaletteItem } from "./PaletteItem"
import { rankPaletteItems } from "./rankPaletteItems"

const item = (
  id: string,
  title: string,
  source: PaletteItem["source"],
  keywords: string[] = []
): PaletteItem => ({
  id,
  title,
  keywords,
  Icon: Zap,
  source,
  group: source,
  subtitle: null,
  binding: null,
  run: () => {},
})

const items = [
  item("settings", "Open settings", "command"),
  item("repos", "Open repos", "command"),
  item("chat:1", "Settings page redesign", "chat"),
  item("chat:2", "Login bug", "chat", ["settings"]),
  item("chat:3", "Settings", "chat"),
]

const rank = (search: string) =>
  rankPaletteItems(items, search).map((i) => i.id)

describe("rankPaletteItems", () => {
  it("shows only commands before a search", () => {
    expect(rank("  ")).toEqual(["settings", "repos"])
  })

  it("lists commands first, then chats by best match, title before keywords", () => {
    expect(rank("settings")).toEqual(["settings", "chat:3", "chat:1", "chat:2"])
  })

  it("leaves out what doesn't match", () => {
    expect(rank("login")).toEqual(["chat:2"])
  })
})

import { describe, expect, it } from "vitest"
import { shortcutBinding } from "./shortcutBinding"
import { type ShortcutId, shortcuts } from "./shortcuts"

const ids = Object.keys(shortcuts) as ShortcutId[]

describe("shortcutBinding", () => {
  it("gives every shortcut keys in the pro scheme", () => {
    for (const id of ids) expect(shortcutBinding(id, "pro")).not.toBeNull()
  })

  it("leaves shortcuts out of the chill scheme", () => {
    expect(shortcutBinding("newChat", "chill")?.keys).toBe("mod+n")
    expect(shortcutBinding("pinChat", "chill")).toBeNull()
  })

  it("gives chill only keys pro has too, so moving up keeps them", () => {
    for (const id of ids) {
      const chill = shortcutBinding(id, "chill")?.keys.split(",") ?? []
      const pro = shortcutBinding(id, "pro")?.keys.split(",") ?? []
      for (const keys of chill) expect(pro).toContain(keys)
    }
  })

  it("has no keys without a shortcut", () => {
    expect(shortcutBinding(undefined, "pro")).toBeNull()
  })
})

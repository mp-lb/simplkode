import { describe, expect, it } from "vitest"
import { shortcutBinding } from "./shortcutBinding"
import { type ShortcutId, shortcuts } from "./shortcuts"

const ids = Object.keys(shortcuts) as ShortcutId[]

describe("shortcutBinding", () => {
  it("gives every shortcut keys in the pro scheme", () => {
    for (const id of ids) expect(shortcutBinding(id, "pro")).not.toBeNull()
  })

  it("leaves shortcuts out of the simple scheme", () => {
    expect(shortcutBinding("newChat", "simple")?.keys).toBe("mod+n")
    expect(shortcutBinding("pinChat", "simple")).toBeNull()
  })

  it("gives simple only keys pro has too, so moving up keeps them", () => {
    for (const id of ids) {
      const simple = shortcutBinding(id, "simple")?.keys.split(",") ?? []
      const pro = shortcutBinding(id, "pro")?.keys.split(",") ?? []
      for (const keys of simple) expect(pro).toContain(keys)
    }
  })

  it("has no keys without a shortcut", () => {
    expect(shortcutBinding(undefined, "pro")).toBeNull()
  })
})

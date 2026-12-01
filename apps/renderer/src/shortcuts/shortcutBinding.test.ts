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
    expect(shortcutBinding("nextChat", "simple")).toBeNull()
  })

  it("has no keys without a shortcut", () => {
    expect(shortcutBinding(undefined, "pro")).toBeNull()
  })
})

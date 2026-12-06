import { describe, expect, it } from "vitest"
import { paletteCommands } from "./paletteCommands"
import type { ShortcutId } from "../shortcuts/shortcuts"

const handlers = (...ids: ShortcutId[]) =>
  new Map(ids.map((id) => [id, () => {}] as const))

describe("paletteCommands", () => {
  it("lists only commands something handles, in the shortcuts' order", () => {
    const ids = paletteCommands(handlers("pinChat", "newChat"), "pro").map(
      (c) => c.id
    )

    expect(ids).toEqual(["newChat", "pinChat"])
  })

  it("leaves out commands that need their keys", () => {
    const ids = paletteCommands(
      handlers("filterByTagNumber", "commandPalette", "tagChat"),
      "pro"
    ).map((c) => c.id)

    expect(ids).toEqual(["tagChat"])
  })

  it("keeps commands without keys in the scheme, with no keys", () => {
    const [pin] = paletteCommands(handlers("pinChat"), "simple")

    expect(pin).toMatchObject({ id: "pinChat", binding: null })
  })
})

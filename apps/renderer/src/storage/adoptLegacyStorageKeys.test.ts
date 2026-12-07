import { beforeEach, describe, expect, it } from "vitest"
import { adoptLegacyStorageKeys } from "./adoptLegacyStorageKeys"

beforeEach(() => localStorage.clear())

describe("adoptLegacyStorageKeys", () => {
  it("moves values stored under keys named before the rename", () => {
    localStorage.setItem("simplcode:theme-mode", '"dark"')
    localStorage.setItem("simplcode-account", "{}")

    adoptLegacyStorageKeys(localStorage)

    expect(localStorage.getItem("simplkode:theme-mode")).toBe('"dark"')
    expect(localStorage.getItem("simplkode-account")).toBe("{}")
    expect(localStorage.getItem("simplcode:theme-mode")).toBeNull()
    expect(localStorage.getItem("simplcode-account")).toBeNull()
  })

  it("keeps a value already stored under the current key", () => {
    localStorage.setItem("simplcode:chat-width", "1")
    localStorage.setItem("simplkode:chat-width", "2")

    adoptLegacyStorageKeys(localStorage)

    expect(localStorage.getItem("simplkode:chat-width")).toBe("2")
    expect(localStorage.getItem("simplcode:chat-width")).toBeNull()
  })

  it("leaves other keys alone", () => {
    localStorage.setItem("other", "x")
    localStorage.setItem("simplcodex", "y")

    adoptLegacyStorageKeys(localStorage)

    expect(localStorage.getItem("other")).toBe("x")
    expect(localStorage.getItem("simplcodex")).toBe("y")
  })
})

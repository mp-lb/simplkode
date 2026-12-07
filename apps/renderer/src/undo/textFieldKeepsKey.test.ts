import { describe, expect, it } from "vitest"
import { textFieldKeepsKey } from "./textFieldKeepsKey"

const pressIn = (target: EventTarget) => {
  const event = new KeyboardEvent("keydown")
  Object.defineProperty(event, "target", { value: target })
  return event
}

describe("textFieldKeepsKey", () => {
  const textarea = document.createElement("textarea")

  it("gives the app the key outside text fields", () => {
    const button = document.createElement("button")
    expect(textFieldKeepsKey(pressIn(button), false, 0, 100)).toBe(false)
  })

  it("gives the app the key in a text field not typed in since the stack changed", () => {
    expect(textFieldKeepsKey(pressIn(textarea), true, 200, 100)).toBe(false)
  })

  it("keeps the key for the text field once typed in since", () => {
    expect(textFieldKeepsKey(pressIn(textarea), true, 100, 200)).toBe(true)
  })

  it("keeps the key for the text field when the stack has nothing to take", () => {
    expect(textFieldKeepsKey(pressIn(textarea), false, 200, 100)).toBe(true)
  })
})

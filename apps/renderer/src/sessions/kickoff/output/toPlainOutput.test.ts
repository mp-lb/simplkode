import { describe, expect, it } from "vitest"
import { toPlainOutput } from "./toPlainOutput"

describe("toPlainOutput", () => {
  it("drops colours", () => {
    expect(toPlainOutput("\u001b[32mok\u001b[0m done")).toBe("ok done")
  })

  it("keeps a redrawn line's last state", () => {
    expect(toPlainOutput("10%\r50%\r100%\nnext")).toBe("100%\nnext")
  })

  it("treats Windows line ends as line ends", () => {
    expect(toPlainOutput("a\r\nb\r\n")).toBe("a\nb\n")
  })
})

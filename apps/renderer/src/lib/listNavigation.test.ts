import { describe, expect, it } from "vitest"
import { listNavigation as nav } from "./listNavigation"

const list = ["a", "b", "c"]

describe("listNavigation", () => {
  it("gets the head and tail", () => {
    expect(nav.getHead(list)).toBe("a")
    expect(nav.getTail(list)).toBe("c")
    expect(nav.getHead([])).toBeNull()
    expect(nav.getTail([])).toBeNull()
  })

  it("steps one item, stopping at the ends", () => {
    expect(nav.getNext(list, "a")).toBe("b")
    expect(nav.getPrev(list, "b")).toBe("a")
    expect(nav.getNext(list, "c")).toBeNull()
    expect(nav.getPrev(list, "a")).toBeNull()
  })

  it("cycles round the ends when asked", () => {
    expect(nav.getNext(list, "c", { cycle: true })).toBe("a")
    expect(nav.getPrev(list, "a", { cycle: true })).toBe("c")
  })

  it("starts next at the head and previous at the tail, without a current item", () => {
    expect(nav.getNext(list, null)).toBe("a")
    expect(nav.getPrev(list, null)).toBe("c")
    expect(nav.getNext(list, "z")).toBe("a")
    expect(nav.getNext([], null, { cycle: true })).toBeNull()
  })
})

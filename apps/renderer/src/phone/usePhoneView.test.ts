import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { usePhoneView } from "./usePhoneView"

describe("usePhoneView", () => {
  it("opens a chat as a history entry, and goes back to the list on back", () => {
    const { result } = renderHook(() => usePhoneView())
    const before = history.length

    act(() => result.current.showChat())
    expect(result.current.view).toBe("chat")
    expect(history.length).toBe(before + 1)

    // Showing the chat again doesn't stack another entry.
    act(() => result.current.showChat())
    expect(history.length).toBe(before + 1)

    act(() => window.dispatchEvent(new PopStateEvent("popstate")))
    expect(result.current.view).toBe("list")
  })
})

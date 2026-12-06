import type { GitRepoResult } from "@mp-lb/simplcode-app"
import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useResultFlash } from "./useResultFlash"

const result = (status: GitRepoResult["status"]) =>
  ({ status, message: "" }) as unknown as GitRepoResult

afterEach(() => vi.useRealTimers())

describe("useResultFlash", () => {
  it("flashes a success for a moment, and never a failure", () => {
    vi.useFakeTimers()

    const { result: flash, rerender } = renderHook(
      (props: { r: GitRepoResult | null }) => useResultFlash(props.r),
      { initialProps: { r: null as GitRepoResult | null } }
    )

    rerender({ r: result("committed") })
    expect(flash.current).toBe("committed")
    act(() => vi.advanceTimersByTime(2000))
    expect(flash.current).toBeNull()

    rerender({ r: result("failed") })
    expect(flash.current).toBeNull()
  })
})

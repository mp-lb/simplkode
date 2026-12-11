import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DelayedLoading } from "./DelayedLoading"

describe("DelayedLoading", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("shows nothing for a quick load", () => {
    const { unmount } = render(<DelayedLoading>Loading</DelayedLoading>)
    expect(screen.queryByText("Loading")).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(499))
    expect(screen.queryByText("Loading")).not.toBeInTheDocument()
    unmount()
  })

  it("shows the loading state once a load is slow", () => {
    render(<DelayedLoading>Loading</DelayedLoading>)
    act(() => vi.advanceTimersByTime(500))
    expect(screen.getByText("Loading")).toBeInTheDocument()
  })
})

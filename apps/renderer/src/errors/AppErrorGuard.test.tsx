import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { AppErrorGuard } from "./AppErrorGuard"

let broken = true

function Flaky() {
  if (broken) throw new Error("Row label missing")
  return <p>Recovered</p>
}

describe("AppErrorGuard", () => {
  afterEach(() => vi.restoreAllMocks())

  it("shows the error instead of a blank window, and logs it", () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    broken = true
    render(
      <AppErrorGuard>
        <Flaky />
      </AppErrorGuard>
    )

    expect(screen.getByText("Something went wrong")).toBeTruthy()
    expect(screen.getByText("Row label missing")).toBeTruthy()
    expect(logged).toHaveBeenCalledWith(
      "Render error:",
      expect.any(Error),
      expect.any(String)
    )
  })

  it("renders the app again on Try again", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    broken = true
    render(
      <AppErrorGuard>
        <Flaky />
      </AppErrorGuard>
    )

    broken = false
    fireEvent.click(screen.getByText("Try again"))

    expect(screen.getByText("Recovered")).toBeTruthy()
  })
})

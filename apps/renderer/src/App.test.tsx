import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesktopBridge } from "./DesktopBridge"
import { App } from "./App"

vi.mock("./UpdatesDialog", () => ({ UpdatesDialog: () => null }))

afterEach(() => {
  delete window.simplcode
  localStorage.clear()
})

describe("App", () => {
  it("shows the sessions sidebar in the desktop app", () => {
    window.simplcode = { build: { kind: "release" } } as DesktopBridge
    render(<App />)

    expect(screen.getByText("Sessions")).toBeVisible()
  })

  it("explains when opened outside the desktop app", () => {
    render(<App />)
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Open Simplcode in the desktop app."
    )
  })
})

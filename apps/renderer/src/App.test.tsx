import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesktopBridge } from "./DesktopBridge"
import { App } from "./App"

vi.mock("./UpdatesDialog", () => ({ UpdatesDialog: () => null }))

const installBridge = (greet: DesktopBridge["greet"]) => {
  window.simplcode = { greet } as DesktopBridge
}

afterEach(() => {
  delete window.simplcode
})

describe("App", () => {
  it("shows loading, then the greeting from the main process", async () => {
    installBridge(vi.fn().mockResolvedValue({ message: "Hello, Simplcode." }))
    render(<App />)

    expect(screen.getByRole("status")).toHaveTextContent("Loading")
    expect(await screen.findByTestId("greeting")).toHaveTextContent(
      "Hello, Simplcode."
    )
  })

  it("shows an error and retries", async () => {
    const greet = vi
      .fn()
      .mockRejectedValueOnce(new Error("IPC failed"))
      .mockResolvedValueOnce({ message: "Hello, Simplcode." })

    installBridge(greet)
    render(<App />)

    expect(await screen.findByRole("alert")).toHaveTextContent("IPC failed")
    await userEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(await screen.findByTestId("greeting")).toHaveTextContent(
      "Hello, Simplcode."
    )
  })

  it("explains when opened outside the desktop app", async () => {
    render(<App />)
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Open Simplcode in the desktop app."
    )
  })
})

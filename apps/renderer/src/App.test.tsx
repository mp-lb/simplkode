import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { App } from "./App"

describe("App", () => {
  it("explains when opened outside the desktop app", () => {
    render(<App />)
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Open simplkode in the desktop app."
    )
  })
})

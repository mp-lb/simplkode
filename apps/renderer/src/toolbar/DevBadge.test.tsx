import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { DesktopBridge } from "../DesktopBridge"
import { DevBadge } from "./DevBadge"

const installBuild = (build: DesktopBridge["build"]) => {
  window.simplkode = { build } as DesktopBridge
}

afterEach(() => {
  delete window.simplkode
})

describe("DevBadge", () => {
  it("marks a dev build with just DEV", () => {
    installBuild({ kind: "dev", instance: "agent-tabs", branch: "feature/x" })
    render(<DevBadge />)

    expect(
      screen.getByRole("note", { name: "Development build" })
    ).toHaveTextContent(/^DEV$/)
  })

  it("renders nothing for a release or a plain browser", () => {
    installBuild({ kind: "release" })
    const { container } = render(<DevBadge />)
    expect(container).toBeEmptyDOMElement()

    delete window.simplkode
    const browser = render(<DevBadge />)
    expect(browser.container).toBeEmptyDOMElement()
  })
})

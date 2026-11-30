import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { DesktopBridge } from "../DesktopBridge"
import { DevBadge } from "./DevBadge"

const installBuild = (build: DesktopBridge["build"]) => {
  window.simplcode = { build } as DesktopBridge
}

afterEach(() => {
  delete window.simplcode
})

describe("DevBadge", () => {
  it("marks a dev build with its branch and instance", () => {
    installBuild({ kind: "dev", instance: "agent-tabs", branch: "feature/x" })
    render(<DevBadge />)

    expect(
      screen.getByRole("note", { name: "Development build" })
    ).toHaveTextContent("DEVfeature/x · instance agent-tabs")
  })

  it("leaves the default instance unlabelled", () => {
    installBuild({ kind: "dev", instance: "default", branch: "main" })
    render(<DevBadge />)

    expect(screen.getByRole("note")).toHaveTextContent("DEVmain")
  })

  it("renders nothing for a release or a plain browser", () => {
    installBuild({ kind: "release" })
    const { container } = render(<DevBadge />)
    expect(container).toBeEmptyDOMElement()

    delete window.simplcode
    const browser = render(<DevBadge />)
    expect(browser.container).toBeEmptyDOMElement()
  })
})

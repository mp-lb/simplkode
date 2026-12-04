import type { Integration } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { integrationStatus } from "./integrationStatus"

const integration = (overrides: Partial<Integration>): Integration => ({
  id: "antigravity",
  kind: "provider",
  name: "Antigravity",
  description: "Google's agent.",
  installed: true,
  version: null,
  signedIn: null,
  ready: false,
  message: null,
  offers: [],
  ...overrides,
})

describe("integrationStatus", () => {
  it("says what's missing, most basic first", () => {
    expect(integrationStatus(integration({ ready: true })).text).toBe("Ready")
    expect(integrationStatus(integration({ installed: false })).text).toBe(
      "Not installed"
    )

    expect(integrationStatus(integration({ signedIn: false })).text).toBe(
      "Not signed in"
    )

    expect(integrationStatus(integration({})).text).toBe("Not ready")
  })
})

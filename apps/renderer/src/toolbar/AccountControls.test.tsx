import type { FleetState } from "@mp-lb/simplkode-app"
import { fireEvent, render, screen } from "@testing-library/react"
import * as Effect from "effect/Effect"
import { expect, it, vi } from "vitest"
import { AccountControls } from "./AccountControls"

const syncSettingsNow = vi.fn(() => Effect.succeed(null))

const state: FleetState = {
  account: {
    user: { name: "Ada", email: "ada@example.com", id: "ada" },
    signingIn: false,
    signInUrl: null,
    error: null,
  },
  relay: "connected",
  self: { id: "a", name: "Laptop" },
  computers: [],
  devices: [],
  newDevices: [],
  phoneUrl: "https://example.com",
}

const fleet = vi.fn(() => state)
vi.mock("../fleet/useFleetState", () => ({ useFleetState: () => fleet() }))
vi.mock("../server/useSessionsConnection", () => ({
  useSessionsConnection: () => ({ app: { syncSettingsNow } }),
}))

function openSync() {
  render(<AccountControls />)
  fireEvent.click(screen.getByRole("button", { name: "Settings sync" }))
}

it("groups the account, remote status and sync and allows a first upload with no peers", async () => {
  openSync()
  expect(screen.getByRole("button", { name: "Ada" })).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: "Remote kontrol" })
  ).toBeInTheDocument()

  expect(await screen.findByText("Never synced")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Sync now" })).toBeEnabled()
})

it("shows the last sync and waits for a manual click", async () => {
  fleet.mockReturnValueOnce({
    ...state,
    lastSettingsSync: 123456789,
  })

  openSync()
  expect(await screen.findByText(/Last synced/)).toBeInTheDocument()
  expect(syncSettingsNow).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole("button", { name: "Sync now" }))
  expect(
    await screen.findByText("Synced to your MAP Lab account.")
  ).toBeInTheDocument()

  expect(syncSettingsNow).toHaveBeenCalledTimes(1)
})

it("offers MAP Lab sign-in when signed out", async () => {
  fleet.mockReturnValueOnce({
    ...state,
    account: { ...state.account, user: null },
    relay: "off",
  })

  openSync()
  expect(
    await screen.findByRole("button", { name: "Sign in with MAP Lab" })
  ).toBeInTheDocument()
})

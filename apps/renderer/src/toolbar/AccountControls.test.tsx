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
const retryComputer = vi.fn(() => Effect.void)
const removeDevice = vi.fn(() => Effect.void)
const acknowledgeNewDevices = vi.fn(() => Effect.void)
const setHidden = vi.fn()
vi.mock("../sessions/data/useSessionList", () => ({
  useSessionList: () => [
    { id: "chat", status: "running", workingSubagents: 1 },
  ],
}))

vi.mock("../server/useSessionsConnection", () => ({
  useSessionsConnection: () => ({
    app: {
      syncSettingsNow,
      retryComputer,
      removeDevice,
      acknowledgeNewDevices,
    },
    fleet: {
      subscribe: () => () => {},
      computerOf: () => "b",
      visibility: { isHidden: () => false, setHidden },
    },
  }),
}))

function openSync() {
  render(<AccountControls />)
  fireEvent.click(screen.getByRole("button", { name: "Settings sync" }))
}

it("groups the account, remote status and sync and allows a first upload with no peers", async () => {
  openSync()
  expect(screen.getByRole("button", { name: "Ada" })).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Devices" })).toBeInTheDocument()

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

it("keeps the phone link and QR code one step from Devices", async () => {
  render(<AccountControls />)
  fireEvent.click(screen.getByRole("button", { name: "Devices" }))
  expect(await screen.findByText("This computer")).toBeInTheDocument()
  expect(screen.getByText("Connected to your network")).toBeInTheDocument()
  expect(screen.getByText("End-to-end encrypted")).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "Add a device" }))
  expect(
    await screen.findByAltText("QR code for the phone page")
  ).toBeInTheDocument()

  expect(screen.getByRole("link", { name: state.phoneUrl })).toHaveAttribute(
    "href",
    state.phoneUrl
  )

  expect(screen.getByText("Another computer")).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "Back to devices" }))
  expect(screen.getByText("Computers")).toBeInTheDocument()
})

it("retains device alerts, visibility, retry, and confirmed removal", async () => {
  const peer = {
    id: "b",
    name: "Desk",
    lastSeen: Date.now(),
    version: { appVersion: "1.2", capabilities: [] },
  }

  fleet.mockReturnValueOnce({
    ...state,
    computers: [
      { ...peer, state: { status: "online" } },
      {
        ...peer,
        id: "c",
        name: "Server",
        state: { status: "needsUpdate", update: "computer" },
      },
      { ...peer, id: "d", name: "Travel", state: { status: "offline" } },
    ],
    devices: [
      { id: "phone", name: "Phone", online: false, lastSeen: Date.now() },
    ],
    newDevices: [
      { id: "phone", name: "Phone", serves: false, firstSeen: Date.now() },
    ],
  })

  render(<AccountControls />)
  fireEvent.click(screen.getByRole("button", { name: /Devices/ }))
  expect(await screen.findByText("Mobile devices")).toBeInTheDocument()
  expect(screen.getByText("2 online")).toBeInTheDocument()
  expect(screen.getByText(/Online, simplkode 1.2/)).toBeInTheDocument()
  expect(screen.getByText(/2 agents working/)).toBeInTheDocument()
  expect(screen.getByText(/Offline, last seen/)).toBeInTheDocument()
  expect(screen.getByText(/^Seen /)).toBeInTheDocument()
  fireEvent.click(screen.getByText("Got it"))
  expect(acknowledgeNewDevices).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByLabelText("Try Server again"))
  expect(retryComputer).toHaveBeenCalledWith({ id: "c" })
  fireEvent.click(screen.getByLabelText(/Hide chats from Desk/))
  expect(setHidden).toHaveBeenCalledWith("b", true)

  const confirm = vi
    .spyOn(window, "confirm")
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true)

  fireEvent.click(screen.getByLabelText("Remove Desk"))
  expect(removeDevice).not.toHaveBeenCalled()
  fireEvent.click(screen.getByLabelText("Remove Phone"))
  expect(removeDevice).toHaveBeenCalledWith({ id: "phone" })
  confirm.mockRestore()
})

it("offers sign-in directly from Devices", async () => {
  fleet.mockReturnValueOnce({
    ...state,
    account: { ...state.account, user: null },
    relay: "off",
  })

  render(<AccountControls />)
  fireEvent.click(screen.getByRole("button", { name: "Devices" }))
  expect(
    await screen.findByRole("button", { name: "Sign in with MAP Lab" })
  ).toBeInTheDocument()
})

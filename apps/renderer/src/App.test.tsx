import { toSessionSummary, type Session } from "@mp-lb/simplcode-session"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesktopBridge } from "./DesktopBridge"
import { App } from "./App"
import type { SessionsBridge } from "./sessions/SessionsBridge"

vi.mock("./UpdatesDialog", () => ({ UpdatesDialog: () => null }))

const createdSession: Session = {
  id: "s1",
  title: "Fix the tests",
  providerId: "claude",
  cwd: "/home/ada",
  status: "running",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  providerSessionId: null,
  items: [
    {
      kind: "user_message",
      id: "u1",
      text: "Fix the tests",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
}

const installBridge = (overrides: Partial<SessionsBridge> = {}) => {
  const sessions: SessionsBridge = {
    list: vi.fn().mockResolvedValue([]),
    get: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue(createdSession),
    send: vi.fn().mockResolvedValue(undefined),
    interrupt: vi.fn().mockResolvedValue(undefined),
    defaults: vi.fn().mockResolvedValue({
      cwd: "/home/ada",
      providers: [{ id: "claude", label: "Claude" }],
    }),
    pickFolder: vi.fn().mockResolvedValue(null),
    onChange: vi.fn().mockReturnValue(() => {}),
    ...overrides,
  }

  window.simplcode = { build: { kind: "release" }, sessions } as DesktopBridge
  return sessions
}

/**
 * Types into the message box. Focuses it directly: in jsdom every element has
 * a zero-size box, so the resize handle's hit area swallows clicks.
 */
const typeMessage = async (text: string) => {
  screen.getByRole("textbox", { name: "Message" }).focus()
  await userEvent.keyboard(text)
}

afterEach(() => {
  delete window.simplcode
  localStorage.clear()
})

describe("App", () => {
  it("creates a session from the first message and opens it", async () => {
    const sessions = installBridge()
    render(<App />)

    expect(screen.getByRole("heading", { name: "New session" })).toBeVisible()
    await screen.findByText("/home/ada")
    await typeMessage("Fix the tests{Enter}")

    expect(sessions.create).toHaveBeenCalledWith({
      providerId: "claude",
      cwd: "/home/ada",
      text: "Fix the tests",
    })

    expect(
      await screen.findByRole("heading", { name: "Fix the tests" })
    ).toBeVisible()

    expect(screen.getByRole("button", { name: "Stop" })).toBeVisible()
  })

  it("lists saved sessions and opens one", async () => {
    const summary = toSessionSummary(createdSession)
    installBridge({
      list: vi.fn().mockResolvedValue([{ ...summary, status: "idle" }]),
      get: vi.fn().mockResolvedValue({ ...createdSession, status: "idle" }),
    })

    render(<App />)

    await userEvent.click(
      await screen.findByRole("button", { name: "Fix the tests" })
    )

    expect(
      await screen.findByRole("heading", { name: "Fix the tests" })
    ).toBeVisible()

    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull()
  })

  it("shows why a session could not start", async () => {
    installBridge({ create: vi.fn().mockRejectedValue(new Error("No claude")) })
    render(<App />)

    await screen.findByText("/home/ada")
    await typeMessage("Hi{Enter}")
    expect(await screen.findByRole("alert")).toHaveTextContent("No claude")
  })

  it("explains when opened outside the desktop app", () => {
    render(<App />)
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Open Simplcode in the desktop app."
    )
  })
})

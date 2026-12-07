import type { AppSettings, Integration } from "@mp-lb/simplkode-app"
import { fireEvent, render, screen } from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { createStore, Provider } from "jotai"
import { describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { sessionsConnectionContext } from "../server/sessionsConnectionContext"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { IntegrationsDialog } from "./IntegrationsDialog"

const settings: AppSettings = {
  reposFolder: "~/Work",
  worktreesFolder: "~/Documents/simplkode/worktrees",
  organizerInstructions: "",
  integrations: { git: true, zapper: false },
}

const agent: Integration = {
  id: "claude",
  kind: "agent",
  name: "Claude Code",
  description: "Anthropic's coding agent.",
  installed: true,
  version: "1.0.0",
  signedIn: true,
  ready: true,
  message: null,
  offers: [],
}

const quickChat: Integration = {
  id: "openrouter",
  kind: "quick_chat",
  name: "OpenRouter",
  description: "Many models through one API key.",
  installed: true,
  version: null,
  signedIn: false,
  ready: false,
  message: null,
  offers: [],
}

describe("IntegrationsDialog", () => {
  it("splits agents, quick chats and other integrations and toggles Zapper", async () => {
    const saveSettings = vi.fn(() => Effect.void)

    const connection = {
      app: {
        integrations: () => Stream.succeed([agent, quickChat]),
        settings: () => Stream.succeed(settings),
        saveSettings,
      },
    } as never

    const store = createStore()
    store.set(openDialogAtom, "integrations")

    render(
      <Provider store={store}>
        <TooltipProvider>
          <sessionsConnectionContext.Provider value={connection}>
            <IntegrationsDialog />
          </sessionsConnectionContext.Provider>
        </TooltipProvider>
      </Provider>
    )

    expect(
      await screen.findByRole("heading", { name: "Agents" })
    ).toBeInTheDocument()

    expect(
      screen.getByRole("heading", { name: "Other integrations" })
    ).toBeInTheDocument()

    const quickChats = screen.getByRole("region", { name: "Quick chats" })
    expect(await screen.findByText("Claude Code")).toBeInTheDocument()
    expect(quickChats).toHaveTextContent("OpenRouter")
    expect(quickChats).not.toHaveTextContent("Claude Code")
    expect(screen.getByText("Zapper")).toBeInTheDocument()

    const toggle = screen.getByRole("switch", { name: "Enable Zapper" })
    expect(toggle).toHaveAttribute("aria-checked", "false")

    fireEvent.click(toggle)

    expect(saveSettings).toHaveBeenCalledWith({
      settings: {
        ...settings,
        integrations: { git: true, zapper: true },
      },
    })
  })
})

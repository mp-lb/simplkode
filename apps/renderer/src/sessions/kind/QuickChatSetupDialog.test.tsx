import {
  ProviderId,
  type Provider as ChatProvider,
} from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { GlobalShortcuts } from "../../shortcuts/GlobalShortcuts"
import { openDialogAtom } from "../../toolbar/openDialogAtom"
import { useProviders } from "../data/useProviders"
import { DraftComposer } from "../DraftComposer"
import { KickoffProvider } from "../kickoff/KickoffProvider"
import { QuickChatSetupDialog } from "./QuickChatSetupDialog"
import { quickChatRequestedAtom } from "./quickChatRequestedAtom"

vi.mock("../data/useProviders", () => ({ useProviders: vi.fn() }))

vi.mock("../../integrations/useIntegrations", () => ({
  useIntegrations: () => [
    {
      id: "openrouter",
      kind: "quick_chat",
      name: "OpenRouter",
      installed: true,
      signedIn: false,
      ready: false,
      offers: [{ action: "signIn", label: "Add API key" }],
    },
  ],
}))

const model: ChatProvider = {
  id: ProviderId.make("openrouter"),
  name: "OpenRouter",
  kind: "quick_chat",
  status: "ready",
  message: null,
  models: [{ id: "model", name: "Model", isDefault: true }],
  access: ["full"],
  skills: [],
  slashCommands: [],
}

function setup() {
  const store = createStore()
  const onNewChat = vi.fn()

  const view = () => (
    <Provider store={store}>
      <TooltipProvider>
        <GlobalShortcuts onNewChat={onNewChat} />
        <QuickChatSetupDialog />
        <KickoffProvider>
          <DraftComposer
            draftId={null}
            onDraftCreated={vi.fn()}
            onStarted={vi.fn()}
            onCleared={vi.fn()}
          />
        </KickoffProvider>
      </TooltipProvider>
    </Provider>
  )

  vi.mocked(useProviders).mockReturnValue([{ ...model, kind: "agent" }])
  const { rerender } = render(view())
  return {
    store,
    onNewChat,
    connect() {
      vi.mocked(useProviders).mockReturnValue([model])
      rerender(view())
    },
  }
}

it.each(["shortcut", "toggle"])(
  "opens quick chat setup from the %s and continues after connecting",
  async (entry) => {
    const { store, onNewChat, connect } = setup()
    const toggle = screen.getByRole("button", { name: "Quick chat" })
    if (entry === "shortcut") {
      fireEvent.keyDown(document.body, {
        key: "N",
        code: "KeyN",
        ctrlKey: true,
        shiftKey: true,
      })
    } else fireEvent.click(toggle)

    const dialog = await screen.findByRole("dialog", {
      name: "Set up quick chats",
    })

    expect(dialog).toHaveTextContent("Add an API key")
    expect(screen.getByRole("button", { name: "Add API key" })).toBeEnabled()
    expect(onNewChat).not.toHaveBeenCalled()
    expect(store.get(quickChatRequestedAtom)).toBe(false)
    connect()
    fireEvent.click(
      await screen.findByRole("button", { name: "Continue to quick chat" })
    )

    expect(store.get(openDialogAtom)).toBeNull()
    expect(onNewChat).toHaveBeenCalledTimes(entry === "shortcut" ? 1 : 0)
    expect(toggle).toHaveAttribute("aria-pressed", "true")
  }
)

it("leaves the current chat alone when setup is cancelled", async () => {
  const { store, onNewChat, connect } = setup()
  fireEvent.click(screen.getByRole("button", { name: "Quick chat" }))
  fireEvent.click(await screen.findByRole("button", { name: "Close" }))
  connect()
  expect(store.get(openDialogAtom)).toBeNull()
  expect(onNewChat).not.toHaveBeenCalled()
  expect(screen.getByRole("button", { name: "Quick chat" })).toHaveAttribute(
    "aria-pressed",
    "false"
  )
})

it("starts directly when a quick chat model is ready", () => {
  const { store, onNewChat, connect } = setup()
  connect()
  fireEvent.keyDown(document.body, {
    key: "N",
    code: "KeyN",
    ctrlKey: true,
    shiftKey: true,
  })

  expect(onNewChat).toHaveBeenCalledTimes(1)
  expect(store.get(openDialogAtom)).toBeNull()
  expect(screen.getByRole("button", { name: "Quick chat" })).toHaveAttribute(
    "aria-pressed",
    "true"
  )
})

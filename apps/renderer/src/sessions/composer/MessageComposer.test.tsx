import { ProviderId, type Provider } from "@mp-lb/simplkode-sessions"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { createRef } from "react"
import { describe, expect, it, vi } from "vitest"
import type { SessionsConnection } from "../../server/SessionsConnection"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import type { ComposerHandle } from "./ComposerHandle"
import { MessageComposer } from "./MessageComposer"

const box = () => screen.getByRole("textbox", { name: "Message" })

const type = (text: string) =>
  fireEvent.change(box(), { target: { value: text } })

describe("MessageComposer", () => {
  it("steers with Enter and queues with Mod+Enter while running", async () => {
    const onSend = vi.fn(() => Promise.resolve(true))
    const onQueue = vi.fn(() => Promise.resolve(true))
    render(
      <MessageComposer
        placeholder="Reply…"
        running
        onSend={onSend}
        onQueue={onQueue}
      />
    )

    type("Steer this")
    fireEvent.keyDown(box(), { key: "Enter" })
    await waitFor(() => expect(onSend).toHaveBeenCalledWith("Steer this", []))

    type("Queue this")
    fireEvent.keyDown(box(), { key: "Enter", ctrlKey: true })
    await waitFor(() => expect(onQueue).toHaveBeenCalledWith("Queue this", []))
  })

  it("shows one button: Stop while running with an empty box, Send otherwise", () => {
    const props = {
      placeholder: "Reply…",
      onSend: () => Promise.resolve(true),
      onQueue: () => Promise.resolve(true),
      onStop: () => {},
    }

    const { rerender } = render(<MessageComposer {...props} />)
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull()

    rerender(<MessageComposer {...props} running />)
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull()

    type("Steer this")
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Queue" })).toBeNull()
  })

  it("queues with Mod-click on the send button while running", async () => {
    const onSend = vi.fn(() => Promise.resolve(true))
    const onQueue = vi.fn(() => Promise.resolve(true))
    render(
      <MessageComposer
        placeholder="Reply…"
        running
        onSend={onSend}
        onQueue={onQueue}
      />
    )

    type("Queue this")
    fireEvent.click(screen.getByRole("button", { name: "Send" }), {
      ctrlKey: true,
    })

    await waitFor(() => expect(onQueue).toHaveBeenCalledWith("Queue this", []))
    expect(onSend).not.toHaveBeenCalled()
  })

  it("brings back the last prompt with Up in an empty box", () => {
    render(
      <MessageComposer
        placeholder="Reply…"
        history={["First", "Second"]}
        onSend={() => Promise.resolve(true)}
      />
    )

    fireEvent.keyDown(box(), { key: "ArrowUp" })
    expect(box()).toHaveProperty("value", "Second")
  })

  it("lets the session view replace the draft or add to it", () => {
    const handle = createRef<ComposerHandle>()
    render(
      <MessageComposer
        ref={handle}
        placeholder="Reply…"
        onSend={() => Promise.resolve(true)}
      />
    )

    act(() => handle.current?.setText("Edit me"))
    expect(box()).toHaveProperty("value", "Edit me")

    act(() => handle.current?.insertText("> quoted"))
    expect(box()).toHaveProperty("value", "Edit me\n\n> quoted")
  })

  it("opens mentions for $, /, and @ and inserts the chosen item without sending", async () => {
    const provider: Provider = {
      id: ProviderId.make("claude"),
      name: "Claude",
      kind: "agent",
      status: "ready",
      message: null,
      models: [{ id: "claude-opus", name: "Opus", isDefault: true }],
      access: ["full"],
      skills: [
        {
          name: "review",
          displayName: null,
          description: "Review changes",
          scope: "user",
        },
        {
          name: "ship",
          displayName: null,
          description: "Ship release",
          scope: "project",
        },
      ],
      slashCommands: [
        { name: "compact", description: "Compact context", hint: null },
      ],
    }

    const connection = {
      client: {
        providers: () => Stream.make([provider]),
        commands: () =>
          Effect.succeed({
            skills: provider.skills,
            slashCommands: provider.slashCommands,
          }),
      },
      app: {
        searchFiles: () =>
          Effect.succeed([
            { folder: "/work/app", path: "src/App.tsx", kind: "file" as const },
          ]),
      },
    } as unknown as SessionsConnection

    const onSend = vi.fn(() => Promise.resolve(true))
    render(
      <sessionsConnectionContext.Provider value={connection}>
        <MessageComposer
          placeholder="Reply…"
          mentions={{
            providerId: ProviderId.make("claude"),
            folders: [{ path: "/work/app", label: "app" }],
          }}
          onSend={onSend}
        />
      </sessionsConnectionContext.Provider>
    )

    fireEvent.change(box(), {
      target: { value: "run $", selectionStart: 5 },
    })

    await waitFor(() => expect(screen.getByText("$review")).toBeTruthy())
    fireEvent.keyDown(box(), { key: "ArrowDown" })
    fireEvent.keyDown(box(), { key: "Enter" })
    expect(box()).toHaveProperty("value", "run $ship ")
    expect(onSend).not.toHaveBeenCalled()

    fireEvent.change(box(), {
      target: { value: "@", selectionStart: 1 },
    })

    await waitFor(() => expect(screen.getByText("App.tsx")).toBeTruthy())
    fireEvent.keyDown(box(), { key: "Tab" })
    expect(box()).toHaveProperty("value", "@src/App.tsx ")
    expect(onSend).not.toHaveBeenCalled()
  })
})

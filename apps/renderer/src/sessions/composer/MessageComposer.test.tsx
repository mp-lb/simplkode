import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { createRef } from "react"
import { describe, expect, it, vi } from "vitest"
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

  it("offers queueing only while running", () => {
    const props = {
      placeholder: "Reply…",
      onSend: () => Promise.resolve(true),
      onQueue: () => Promise.resolve(true),
    }

    const { rerender } = render(<MessageComposer {...props} />)
    expect(screen.queryByRole("button", { name: "Queue" })).toBeNull()

    rerender(<MessageComposer {...props} running />)
    expect(screen.getByRole("button", { name: "Queue" })).toBeTruthy()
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
})

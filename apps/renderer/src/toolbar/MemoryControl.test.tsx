import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { expect, it, vi } from "vitest"
import { sessionsConnectionContext } from "../server/sessionsConnectionContext"
import { MemoryControl } from "./MemoryControl"

it("edits the local memory budget without replacing unrelated settings", async () => {
  const saveSettings = vi.fn(() => Effect.void)
  const settings = { worktreesFolder: "/tmp/worktrees", reposFolder: "~/Work" }

  const connection = {
    app: { settings: () => Stream.succeed(settings), saveSettings },
  } as never

  render(
    <sessionsConnectionContext.Provider value={connection}>
      <MemoryControl
        memory={{ usedBytes: 8 * 1024 ** 3, totalBytes: 16 * 1024 ** 3 }}
        agents={{ usedBytes: 6 * 1024 ** 3, enforcement: "active", waiting: 2 }}
      />
    </sessionsConnectionContext.Provider>
  )

  fireEvent.click(screen.getByRole("button", { name: /Memory: 50%/ }))
  const max = await screen.findByLabelText("Hard limit")
  await waitFor(() => expect(max).toBeEnabled())
  expect(screen.getByText("12 GB")).toBeInTheDocument()
  fireEvent.change(max, { target: { value: "50" } })
  expect(screen.getByRole("alert")).toHaveTextContent("below the hard limit")
  fireEvent.change(max, { target: { value: "70" } })
  fireEvent.click(screen.getByRole("button", { name: "Save" }))
  await waitFor(() =>
    expect(saveSettings).toHaveBeenCalledWith({
      settings: {
        ...settings,
        memoryLimits: { throttle: 60, max: 70, pause: 85 },
      },
    })
  )
})

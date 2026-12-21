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
  const max = await screen.findByRole("spinbutton", { name: "Hard limit" })
  await waitFor(() => expect(max).toBeEnabled())
  expect(screen.getAllByText("Off")).toHaveLength(3)
  fireEvent.change(screen.getByRole("slider", { name: "Start throttling" }), {
    target: { value: "60" },
  })

  fireEvent.change(max, { target: { value: "75" } })
  expect(screen.getByText("12 GB")).toBeInTheDocument()
  fireEvent.change(max, { target: { value: "50" } })
  expect(screen.getByRole("alert")).toHaveTextContent("below the hard limit")
  const slider = (name: string) => screen.getByRole("slider", { name })

  expect(slider("Hard limit")).toHaveValue("50")
  fireEvent.change(slider("Hard limit"), { target: { value: "70" } })
  expect(max).toHaveValue(70)
  fireEvent.change(slider("Start throttling"), { target: { value: "55" } })
  fireEvent.change(slider("Pause new launches"), { target: { value: "90" } })
  expect(saveSettings).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole("button", { name: "Reset to defaults" }))
  expect(slider("Start throttling")).toHaveValue("100")
  expect(slider("Hard limit")).toHaveValue("100")
  expect(slider("Pause new launches")).toHaveValue("100")
  fireEvent.change(slider("Hard limit"), { target: { value: "70" } })
  fireEvent.click(screen.getByRole("button", { name: "Save" }))
  await waitFor(() =>
    expect(saveSettings).toHaveBeenCalledWith({
      settings: {
        ...settings,
        memoryLimits: { throttle: 100, max: 70, pause: 100 },
      },
    })
  )
})

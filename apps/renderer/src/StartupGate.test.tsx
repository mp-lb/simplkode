import { act, fireEvent, render, screen } from "@testing-library/react"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { describe, expect, it, vi } from "vitest"
import type { SessionsConnection } from "./server/SessionsConnection"
import { SessionsConnectionProvider } from "./server/SessionsConnectionProvider"
import { SessionsDataProvider } from "./sessions/data/SessionsDataProvider"
import { DraftsProvider } from "./sessions/drafts/DraftsProvider"
import { StartupGate } from "./StartupGate"

const makeConnection = (input?: {
  listReady?: Deferred.Deferred<void>
}): SessionsConnection => {
  const listStream = input?.listReady
    ? Stream.fromEffect(
        Deferred.await(input.listReady).pipe(Effect.as([] as const))
      )
    : Stream.make([] as const)

  return {
    httpBaseUrl: "http://127.0.0.1:1234",
    client: {
      list: () => listStream,
    } as unknown as SessionsConnection["client"],
    app: {
      labels: () => Stream.make([] as const),
      repos: () => Stream.make([] as const),
      drafts: () => Stream.make([] as const),
      locks: () => Stream.make([] as const),
    } as unknown as SessionsConnection["app"],
  }
}

const renderGate = (connect: () => Promise<SessionsConnection>) =>
  render(
    <SessionsConnectionProvider connect={connect}>
      <SessionsDataProvider>
        <DraftsProvider>
          <StartupGate>
            <div data-testid="app-ready">Ready</div>
          </StartupGate>
        </DraftsProvider>
      </SessionsDataProvider>
    </SessionsConnectionProvider>
  )

describe("StartupGate", () => {
  it("shows full-screen loading until connected and initial snapshots arrive", async () => {
    let resolveConnect!: (connection: SessionsConnection) => void

    const connect = () =>
      new Promise<SessionsConnection>((resolve) => {
        resolveConnect = resolve
      })

    const listReady = Effect.runSync(Deferred.make<void>())

    renderGate(connect)

    expect(screen.getByRole("status", { name: "Loading chats" })).toBeVisible()
    expect(screen.queryByTestId("app-ready")).not.toBeInTheDocument()

    // Connected, but session list snapshot hasn't arrived yet: stay on loading.
    await act(async () => {
      resolveConnect(makeConnection({ listReady }))
      await Promise.resolve()
    })

    expect(screen.getByRole("status", { name: "Loading chats" })).toBeVisible()
    expect(screen.queryByTestId("app-ready")).not.toBeInTheDocument()

    // First session list snapshot arrives: open the app.
    await act(async () => {
      Effect.runSync(Deferred.succeed(listReady, undefined))
      await new Promise((resolve) => setTimeout(resolve, 10))
    })

    expect(await screen.findByTestId("app-ready")).toBeVisible()
    expect(
      screen.queryByRole("status", { name: "Loading chats" })
    ).not.toBeInTheDocument()
  })

  it("shows an error state and retries when connecting fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})

    try {
      let attempt = 0

      const connect = vi.fn(async () => {
        attempt += 1
        if (attempt === 1) throw new Error("The local server exited (code 78).")
        return makeConnection()
      })

      renderGate(connect)

      expect(
        await screen.findByText("Could not connect to simplkode")
      ).toBeVisible()

      expect(
        screen.getByText("The local server exited (code 78).")
      ).toBeVisible()

      fireEvent.click(screen.getByRole("button", { name: "Retry" }))

      expect(await screen.findByTestId("app-ready")).toBeVisible()
      expect(connect).toHaveBeenCalledTimes(2)
    } finally {
      consoleError.mockRestore()
    }
  })
})

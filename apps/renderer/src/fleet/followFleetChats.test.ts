import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { SessionsConnection } from "../server/SessionsConnection"
import { fleetCache } from "./fleetCache"
import { followFleetChats } from "./followFleetChats"
import type { FleetSource } from "./FleetSource"
import { rememberComputers } from "./rememberComputers"

const dayAgo = Date.now() - 24 * 60 * 60_000

const laptopChat = {
  id: "laptop-chat",
  title: "From the laptop",
  status: "idle",
  model: { provider: "claude", model: "sonnet" },
  access: "full",
  parentId: null,
  takesMessages: true,
  lastReplyAt: null,
  lastMessagedAt: null,
  createdAt: "2026-12-11T09:00:00.000Z",
  updatedAt: "2026-12-11T09:00:00.000Z",
}

// This window's own computer, with one chat; the relay lists nothing else.
const desk = {
  client: {
    list: () => Stream.make([{ ...laptopChat, id: "desk-chat" }]),
  },
  app: { labels: () => Stream.make([]) },
  httpBaseUrl: null,
} as unknown as SessionsConnection

const source: FleetSource = {
  computers: () => [
    {
      id: "desk",
      name: "Desk",
      local: true,
      state: { status: "online" },
      lastSeen: Date.now(),
      version: null,
    },
  ],
  settled: () => true,
  subscribe: () => () => {},
  connect: () => desk,
}

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe("followFleetChats", () => {
  it("lists a computer offline for a day from cache, with when it was seen", async () => {
    // What this window saw yesterday of the laptop, now gone from the relay.
    localStorage.setItem(
      "simplkode-fleet-computers",
      JSON.stringify([{ id: "laptop", name: "Laptop", lastSeen: dayAgo }])
    )

    localStorage.setItem(
      "simplkode-fleet-chats",
      JSON.stringify({
        laptop: { sessions: [laptopChat], labels: [], at: dayAgo },
      })
    )

    const fleet = rememberComputers(source)
    const chats = followFleetChats(fleet)
    for (let tries = 0; tries < 50 && !chats.sessions(); tries++)
      await new Promise((resolve) => setTimeout(resolve, 10))

    expect(
      chats
        .sessions()
        ?.map((one) => one.id)
        .toSorted()
    ).toEqual(["desk-chat", "laptop-chat"])

    expect(chats.computerOf("laptop-chat" as never)).toBe("laptop")
    expect(fleet.computers().find((one) => one.id === "laptop")).toMatchObject({
      state: { status: "offline" },
      lastSeen: dayAgo,
    })

    expect(fleetCache.read().laptop?.at).toBe(dayAgo)
  })

  it("lists new chats after the server's labels stream breaks", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    let labelReads = 0
    const added = Promise.withResolvers<void>()

    const breaking = {
      client: {
        list: () =>
          Stream.concat(
            Stream.make([{ ...laptopChat, id: "desk-chat" }]),
            Stream.fromEffect(Effect.promise(() => added.promise)).pipe(
              Stream.map(() => [{ ...laptopChat, id: "new-chat" }])
            )
          ),
      },
      app: {
        labels: () =>
          Stream.suspend(() =>
            ++labelReads === 1 ? Stream.die("broken") : Stream.make([])
          ),
      },
      httpBaseUrl: null,
    } as unknown as SessionsConnection

    const chats = followFleetChats({ ...source, connect: () => breaking })
    await vi.waitFor(() => expect(labelReads).toBe(2), 3_000)
    added.resolve()

    await vi.waitFor(() =>
      expect(chats.sessions()?.map((one) => one.id)).toEqual(["new-chat"])
    )
  })
})

import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { describe, expect, it } from "vitest"
import type { SessionsConnection } from "../server/SessionsConnection"
import { fleetConnection } from "./fleetConnection"
import type { FleetMember, FleetSource } from "./FleetSource"

const member = (id: string, local = false): FleetMember => ({
  id,
  name: id,
  local,
  state: { status: "online" },
  lastSeen: 0,
  version: null,
})

// A computer whose calls are recorded, with one chat of its own.
const fakeComputer = (id: string, calls: Array<string>) =>
  ({
    client: {
      list: () => Stream.make([{ id: `${id}-chat`, title: id }]),
      send: (payload: { id: string }) =>
        Effect.sync(() => calls.push(`${id} send ${payload.id}`)),
      start: () => Effect.sync(() => calls.push(`${id} start`)),
      providers: () => Effect.sync(() => calls.push(`${id} providers`)),
    },
    app: {
      labels: () => Stream.make([{ id: `${id}-chat`, tags: [] }]),
      setNotes: (payload: { id: string }) =>
        Effect.sync(() => calls.push(`${id} setNotes ${payload.id}`)),
    },
    httpBaseUrl: null,
  }) as unknown as SessionsConnection

const fleetOf = () => {
  const calls: Array<string> = []

  const computers = {
    desk: fakeComputer("desk", calls),
    laptop: fakeComputer("laptop", calls),
  }

  const source: FleetSource = {
    computers: () => [member("desk", true), member("laptop")],
    settled: () => true,
    subscribe: () => () => {},
    connect: (id) => computers[id as keyof typeof computers],
  }

  const connection = fleetConnection({
    source,
    home: () => "desk",
    httpBaseUrl: null,
  })

  return { calls, connection }
}

const until = async (check: () => boolean) => {
  for (let tries = 0; tries < 100 && !check(); tries++)
    await new Promise((resolve) => setTimeout(resolve, 10))
}

describe("fleetConnection", () => {
  it("lists every computer's chats, and knows whose each is", async () => {
    const { connection } = fleetOf()
    await until(
      () => connection.fleet.computerOf("laptop-chat" as never) !== null
    )

    const listed = await Effect.runPromise(
      connection.client.list().pipe(Stream.runHead)
    )

    expect(
      listed._tag === "Some" && listed.value.map((one) => one.id).toSorted()
    ).toEqual(["desk-chat", "laptop-chat"])

    expect(connection.fleet.computerOf("laptop-chat" as never)).toBe("laptop")
  })

  it("sends a call about a chat to its computer, and the rest home", async () => {
    const { calls, connection } = fleetOf()
    await until(
      () => connection.fleet.computerOf("laptop-chat" as never) !== null
    )

    await Effect.runPromise(
      connection.client.send({ id: "laptop-chat", prompt: "hi" } as never)
    )

    await Effect.runPromise(
      connection.app.setNotes({ id: "desk-chat", notes: "n" } as never)
    )

    await Effect.runPromise(connection.client.providers() as never)
    expect(calls).toEqual([
      "laptop send laptop-chat",
      "desk setNotes desk-chat",
      "desk providers",
    ])
  })

  it("starts new chats on the computer picked for them", async () => {
    const { calls, connection } = fleetOf()
    connection.fleet.setNewChatsOn("laptop")
    await Effect.runPromise(connection.client.start({} as never))
    expect(calls).toEqual(["laptop start"])
  })
})

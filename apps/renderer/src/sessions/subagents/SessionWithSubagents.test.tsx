import type { AppClient } from "@mp-lb/simplcode-app"
import {
  ProviderId,
  SessionId,
  type Entry,
  type SessionsClient,
  type Transcript,
} from "@mp-lb/simplcode-sessions"
import { fireEvent, render, screen, within } from "@testing-library/react"
import * as Stream from "effect/Stream"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import { SessionWithSubagents } from "./SessionWithSubagents"
import { openInTrail } from "./subagentTrail"

const parentId = SessionId.make("parent")
const nativeId = SessionId.make("native")
const delegatedId = SessionId.make("delegated")
const grandchildId = SessionId.make("grandchild")

const agentEntry = (id: string, title: string, child: SessionId): Entry => ({
  id,
  at: "2026-11-29T00:00:00.000Z",
  type: "tool",
  kind: "agent",
  title,
  detail: "done",
  status: "done",
  childSessionId: child,
})

const transcript = (
  id: SessionId,
  title: string,
  options: { parentId: SessionId | null; takesMessages: boolean },
  entries: Entry[]
): Transcript => ({
  session: {
    id,
    lastReplyAt: null,
    title,
    status: "idle",
    model: { provider: ProviderId.make("claude"), model: "claude-opus-5-5" },
    access: "full",
    ...options,
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt: "2026-11-29T00:00:00.000Z",
  },
  entries,
  requests: [],
  queue: [],
})

const transcripts: Record<string, Transcript> = {
  [parentId]: transcript(
    parentId,
    "Parent",
    { parentId: null, takesMessages: true },
    [
      agentEntry("a", "Native task", nativeId),
      agentEntry("b", "Delegated task", delegatedId),
    ]
  ),
  [nativeId]: transcript(
    nativeId,
    "Native child",
    { parentId, takesMessages: false },
    []
  ),
  [delegatedId]: transcript(
    delegatedId,
    "Delegated child",
    { parentId, takesMessages: true },
    [agentEntry("c", "Nested task", grandchildId)]
  ),
  [grandchildId]: transcript(
    grandchildId,
    "Grandchild",
    { parentId: delegatedId, takesMessages: true },
    []
  ),
}

const client = {
  watch: ({ id }: { id: SessionId }) =>
    Stream.make({ type: "snapshot" as const, transcript: transcripts[id]! }),
  providers: () => Stream.make([]),
} as unknown as SessionsClient

// The app's streams the session view follows (labels, tags, drafts), empty.
const app = new Proxy(
  {},
  { get: () => () => Stream.make([]) }
) as unknown as AppClient

function Harness() {
  const [trail, setTrail] = useState<ReadonlyArray<SessionId>>([])

  return (
    <sessionsConnectionContext.Provider
      value={{ client, app, httpBaseUrl: "" }}
    >
      <SessionWithSubagents
        id={parentId}
        trail={trail}
        onOpen={(from, id) => setTrail((t) => openInTrail(t, from, id))}
        onBack={() => setTrail((t) => t.slice(0, -1))}
        onClose={() => setTrail([])}
      />
    </sessionsConnectionContext.Provider>
  )
}

const pane = () => screen.getByRole("complementary", { name: "Subagent" })

describe("SessionWithSubagents", () => {
  it("opens a harness's own subagent read-only beside its parent", async () => {
    render(<Harness />)

    fireEvent.click(
      await screen.findByRole("button", { name: "Open subagent: Native task" })
    )

    expect(await within(pane()).findByText("Native child")).toBeVisible()
    expect(
      within(pane()).getByText(
        "This subagent is run by its provider and can't take messages."
      )
    ).toBeVisible()

    expect(within(pane()).queryByLabelText("Message")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Close subagent" }))
    expect(screen.queryByRole("complementary")).toBeNull()
  })

  it("lets a delegated subagent take messages and opens its own subagents", async () => {
    render(<Harness />)

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Open subagent: Delegated task",
      })
    )

    expect(await within(pane()).findByText("Delegated child")).toBeVisible()
    expect(within(pane()).getByLabelText("Message")).toBeVisible()

    fireEvent.click(
      within(pane()).getByRole("button", { name: "Open subagent: Nested task" })
    )

    expect(await within(pane()).findByText("Grandchild")).toBeVisible()

    fireEvent.click(
      screen.getByRole("button", { name: "Back to the parent subagent" })
    )

    expect(await within(pane()).findByText("Delegated child")).toBeVisible()
  })
})

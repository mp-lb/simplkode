import type { AppClient } from "@mp-lb/simplkode-app"
import {
  ProviderId,
  SessionId,
  type FeedState,
  type SessionsClient,
  type Transcript,
} from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen, within } from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import { makeRun, makeTurnItem } from "../feed/t3like/testing/feedFixtures"
import { makeFeedState } from "../feed/t3like/testing/makeFeedState"
import { SessionWithSubagents } from "./SessionWithSubagents"
import { openInTrail } from "./subagentTrail"

const parentId = SessionId.make("parent")
const nativeId = SessionId.make("native")
const delegatedId = SessionId.make("delegated")
const grandchildId = SessionId.make("grandchild")

const transcript = (
  id: SessionId,
  title: string,
  options: { parentId: SessionId | null; takesMessages: boolean }
): Transcript => ({
  session: {
    id,
    lastReplyAt: null,
    lastMessagedAt: null,
    title,
    status: "idle",
    model: { provider: ProviderId.make("claude"), model: "claude-opus-5-5" },
    access: "full",
    ...options,
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt: "2026-11-29T00:00:00.000Z",
  },
  entries: [],
  requests: [],
  queue: [],
})

const transcripts: Record<string, Transcript> = {
  [parentId]: transcript(parentId, "Parent", {
    parentId: null,
    takesMessages: true,
  }),
  [nativeId]: transcript(nativeId, "Native child", {
    parentId,
    takesMessages: false,
  }),
  [delegatedId]: transcript(delegatedId, "Delegated child", {
    parentId,
    takesMessages: true,
  }),
  [grandchildId]: transcript(grandchildId, "Grandchild", {
    parentId: delegatedId,
    takesMessages: true,
  }),
}

// The feed shows a session's subagents as rows that open them.
const subagentItem = (second: number, title: string, child: SessionId) =>
  makeTurnItem(second, {
    id: `i-${child}`,
    type: "subagent",
    title,
    subagentId: `node-${child}`,
    origin: "provider_native",
    driver: "claudeAgent",
    providerInstanceId: "claudeAgent",
    childThreadId: child,
    prompt: title,
    result: "done",
  })

const feeds: Record<string, FeedState> = {
  [parentId]: makeFeedState({
    runs: [makeRun({ status: "completed" })],
    visibleTurnItems: [
      subagentItem(1, "Native task", nativeId),
      subagentItem(2, "Delegated task", delegatedId),
    ],
  }),
  [delegatedId]: makeFeedState({
    runs: [makeRun({ status: "completed" })],
    visibleTurnItems: [subagentItem(1, "Nested task", grandchildId)],
  }),
}

const client = {
  watch: ({ id }: { id: SessionId }) =>
    Stream.make({ type: "snapshot" as const, transcript: transcripts[id]! }),
  watchFeed: ({ id }: { id: SessionId }) =>
    Stream.make({
      type: "snapshot" as const,
      state: feeds[id] ?? makeFeedState(),
    }),
  providers: () => Stream.make([]),
  commands: () => Effect.succeed({ skills: [], slashCommands: [] }),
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

/** Opens one of the parent's two subagents, which the feed groups. */
const openFromParent = async (title: string) => {
  fireEvent.click(await screen.findByRole("button", { name: "2 subagents" }))
  fireEvent.click(await screen.findByRole("button", { name: `Open ${title}` }))
}

describe("SessionWithSubagents", () => {
  it("opens a harness's own subagent read-only beside its parent", async () => {
    render(<Harness />)

    fireEvent.click(await screen.findByRole("button", { name: "Notes" }))
    await openFromParent("Native task")

    expect(await within(pane()).findByText("Native child")).toBeVisible()
    expect(
      within(pane()).getByText(
        "This subagent is run by its provider and can't take messages."
      )
    ).toBeVisible()

    expect(within(pane()).queryByLabelText("Message")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Close subagent" }))
    expect(screen.queryByRole("complementary", { name: "Subagent" })).toBeNull()

    expect(
      screen.getByRole("complementary", { name: "Session notes" })
    ).toBeVisible()
  })

  it("lets a delegated subagent take messages and opens its own subagents", async () => {
    render(<Harness />)

    await openFromParent("Delegated task")

    expect(await within(pane()).findByText("Delegated child")).toBeVisible()
    expect(within(pane()).getByLabelText("Message")).toBeVisible()

    fireEvent.click(
      await within(pane()).findByRole("button", { name: "Open Nested task" })
    )

    expect(await within(pane()).findByText("Grandchild")).toBeVisible()

    fireEvent.click(
      screen.getByRole("button", { name: "Back to the parent subagent" })
    )

    expect(await within(pane()).findByText("Delegated child")).toBeVisible()
  })
})

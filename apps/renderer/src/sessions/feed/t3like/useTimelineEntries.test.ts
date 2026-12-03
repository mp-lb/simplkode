import type {
  ProjectedTurnItem,
  RunAttempt,
  TurnItem,
} from "@mp-lb/simplcode-contracts"
import type { FeedState } from "@mp-lb/simplcode-sessions"
import { renderHook } from "@testing-library/react"
import * as DateTime from "effect/DateTime"
import { describe, expect, it } from "vitest"
import { makeFeedState } from "./testing/makeFeedState"
import { useTimelineEntries } from "./useTimelineEntries"

const at = (second: number) =>
  DateTime.makeUnsafe(`2026-12-03T10:00:${String(second).padStart(2, "0")}Z`)

/** A visible turn item of run r1's root node, with the fields entries read. */
const row = (
  second: number,
  item: { id: string; type: TurnItem["type"] } & Record<string, unknown>
) =>
  ({
    position: second,
    visibility: "local",
    sourceThreadId: "t1",
    sourceItemId: item.id,
    item: {
      threadId: "t1",
      runId: "r1",
      nodeId: "n1",
      providerThreadId: null,
      providerTurnId: null,
      nativeItemRef: null,
      parentItemId: null,
      ordinal: second,
      status: "completed",
      title: null,
      startedAt: at(second),
      completedAt: at(second),
      updatedAt: at(second),
      ...item,
    },
  }) as unknown as ProjectedTurnItem

const attempt = {
  id: "a1",
  runId: "r1",
  attemptOrdinal: 1,
  rootNodeId: "n1",
  status: "completed",
  completedAt: null,
} as unknown as RunAttempt

const prompt = row(0, {
  id: "i-user",
  type: "user_message",
  messageId: "m-user",
  inputIntent: "turn_start",
  createdBy: "user",
  creationSource: "user",
  text: "Hi",
  attachments: [
    {
      type: "image",
      id: "img1",
      name: "a.png",
      mimeType: "image/png",
      sizeBytes: 1,
    },
  ],
})
const command = row(1, {
  id: "i-cmd",
  type: "command_execution",
  input: "ls",
  exitCode: 0,
})
const compaction = row(2, {
  id: "i-compact",
  type: "compaction",
  driver: null,
  beforeTokenCount: 120_000,
  afterTokenCount: 8_000,
})
const providerError = row(3, {
  id: "i-error",
  type: "error",
  status: "failed",
  failure: {
    class: "provider_error",
    message: "Overloaded",
    code: null,
    retryable: true,
  },
  retry: { attempt: 3, maxAttempts: 3, retryDelayMs: null },
})
const checkpoint = row(4, { id: "i-checkpoint", type: "checkpoint" })
const interrupt = row(5, {
  id: "i-interrupt",
  type: "run_interrupt_request",
  message: "Stopping",
})
const reply = row(6, {
  id: "i-reply",
  type: "assistant_message",
  messageId: "m-reply",
  text: "Hel",
  streaming: true,
})

const feed = (visibleTurnItems: ProjectedTurnItem[]): FeedState =>
  makeFeedState({
    visibleTurnItems,
    attempts: [attempt],
    attachmentUrls: { img1: "http://localhost/img1" },
  })

describe("useTimelineEntries", () => {
  it("derives T3's timeline entries from the feed state", () => {
    const state = feed([
      prompt,
      command,
      compaction,
      providerError,
      checkpoint,
      interrupt,
      reply,
    ])
    const { result } = renderHook(() => useTimelineEntries("s1", state))
    const entries = result.current

    expect(entries.map((entry) => `${entry.kind} ${entry.id}`)).toEqual([
      "message m-user",
      "work i-cmd",
      "work i-compact",
      "work i-error",
      "event i-interrupt",
      "message m-reply",
    ])
    const [user, cmd, compact, error] = entries
    expect(user?.kind === "message" && user.message).toMatchObject({
      role: "user",
      text: "Hi",
      attachments: [{ id: "img1", previewUrl: "http://localhost/img1" }],
    })
    expect(user?.attempt?.id).toBe("a1")
    expect(cmd?.kind === "work" && cmd.entry).toMatchObject({
      label: "Ran command",
      command: "ls",
      tone: "tool",
      toolLifecycleStatus: "completed",
    })
    expect(compact?.kind === "work" && compact.entry.label).toBe(
      "Context compacted 120K → 8K tokens"
    )
    expect(error?.kind === "work" && error.entry.label).toBe(
      "Provider error after 3/3 retries"
    )
  })

  it("patches streaming text into the previous entries", () => {
    // Like the live stream, each update is a new state; renders between keep it.
    const { result, rerender } = renderHook(
      ({ state }) => useTimelineEntries("s1", state),
      { initialProps: { state: feed([prompt, command, reply]) } }
    )
    const before = result.current

    const longer = row(6, {
      id: "i-reply",
      type: "assistant_message",
      messageId: "m-reply",
      text: "Hello",
      streaming: true,
    })
    rerender({ state: feed([prompt, command, longer]) })
    const after = result.current

    expect(after[1]).toBe(before[1])
    expect(after[2]?.kind === "message" && after[2].message.text).toBe("Hello")
  })
})

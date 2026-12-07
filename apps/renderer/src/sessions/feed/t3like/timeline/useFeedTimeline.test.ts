import type { FeedState } from "@mp-lb/simplkode-sessions"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  at,
  command,
  iso,
  makeProviderTurn,
  makeRun,
  prompt,
  reply,
} from "../testing/feedFixtures"
import { makeFeedState } from "../testing/makeFeedState"
import { useFeedTimeline } from "./useFeedTimeline"

const render = (feed: FeedState) =>
  renderHook(({ state }) => useFeedTimeline("t1", state, []), {
    initialProps: { state: feed },
  })

const running = (items: FeedState["visibleTurnItems"]) =>
  makeFeedState({
    runs: [makeRun({ workStartedAt: at(1) })],
    providerTurns: [makeProviderTurn("running")],
    visibleTurnItems: items,
  })

const completed = (items: FeedState["visibleTurnItems"]) =>
  makeFeedState({
    runs: [makeRun({ status: "completed", completedAt: at(9) })],
    providerTurns: [makeProviderTurn("completed")],
    visibleTurnItems: items,
  })

describe("useFeedTimeline", () => {
  it("follows the prompt with a working row timed from the run's start", () => {
    const { result } = render(running([prompt]))
    expect(result.current.rows.map((row) => [row.kind, row.id])).toEqual([
      ["message", "m-user"],
      ["working", "working-indicator-row"],
      ["thinking", "live-activity-row"],
    ])
    expect(result.current.rows[1]).toMatchObject({ createdAt: iso(1) })
  })

  it("groups the running turn's tool calls into one live row", () => {
    const { result } = render(
      running([prompt, command(2), command(3), command(4, "running")])
    )
    const live = result.current.rows.find((row) => row.kind === "work-live")
    expect(live).toMatchObject({
      id: "live-activity-row",
      active: true,
      entry: { command: "ls 4" },
    })
    expect(live?.kind === "work-live" && live.groupedEntries).toHaveLength(3)
  })

  it("folds a finished turn's work and opens it as a tool group", () => {
    const { result } = render(
      completed([prompt, command(2), command(3), reply(5)])
    )
    expect(result.current.rows.map((row) => row.kind)).toEqual([
      "message",
      "turn-fold",
      "message",
    ])
    expect(result.current.rows[1]).toMatchObject({
      label: "Worked for 9s",
      expanded: false,
    })

    act(() => result.current.disclosures.onToggleTurnFold(makeRun({}).id))
    const group = result.current.rows.find((row) => row.kind === "work-toggle")
    expect(group).toMatchObject({ summary: "Ran 2 commands", hiddenCount: 2 })
  })
})

import { describe, expect, it } from "vitest"
import {
  at,
  iso,
  makeProviderSession,
  makeProviderTurn,
  makeRun,
  prompt,
  reply,
} from "../testing/feedFixtures"
import { makeFeedState } from "../testing/makeFeedState"
import { deriveFeedRunState } from "./deriveFeedRunState"

describe("deriveFeedRunState", () => {
  it("names the provider while its session doesn't exist yet", () => {
    const state = deriveFeedRunState(
      makeFeedState({
        runs: [makeRun({ status: "starting", startedAt: null })],
        visibleTurnItems: [prompt],
      })
    )
    expect(state).toMatchObject({
      isWorking: true,
      runningRunId: "r1",
      providerStartingLabel: "Starting Claude",
      providerStarting: { instanceId: "claudeAgent", driver: "claudeAgent" },
    })
  })

  it("shows the provider's startup phase until it answers", () => {
    const feed = makeFeedState({
      runs: [makeRun({})],
      providerSessions: [makeProviderSession("connecting")],
      providerTurns: [makeProviderTurn("running")],
      visibleTurnItems: [prompt],
    })
    expect(deriveFeedRunState(feed).providerStartingLabel).toBe(
      "Connecting to Claude"
    )
    expect(
      deriveFeedRunState({ ...feed, visibleTurnItems: [prompt, reply(3)] })
        .providerStartingLabel
    ).toBeNull()
  })

  it("times the working row from the run's work start", () => {
    const state = deriveFeedRunState(
      makeFeedState({
        runs: [makeRun({ requestedAt: at(0), workStartedAt: at(2) })],
        providerTurns: [makeProviderTurn("running")],
      })
    )
    expect(state.activeTurnStartedAt).toBe(iso(2))
  })

  it("is idle once the run completes", () => {
    const state = deriveFeedRunState(
      makeFeedState({
        runs: [makeRun({ status: "completed", completedAt: at(5) })],
        providerTurns: [makeProviderTurn("completed")],
      })
    )
    expect(state).toMatchObject({
      isWorking: false,
      runningRunId: null,
      activeTurnStartedAt: null,
      providerStartingLabel: null,
    })
  })
})

import { describe, expect, it } from "vitest"
import { applyIntegrationEvent } from "./applyIntegrationEvent"
import { startRun } from "./startRun"

const signIn = startRun({ action: "signIn", label: "Sign in" })

describe("applyIntegrationEvent", () => {
  it("keeps the run's id, progress, page and prompt as they come", () => {
    const run = [
      { _tag: "started", runId: "run-1" } as const,
      { _tag: "progress", text: "Opening Google…" } as const,
      {
        _tag: "url",
        url: "https://accounts.google.com/x",
        opened: true,
      } as const,
      { _tag: "prompt", promptId: "p1", label: "Code", secret: false } as const,
    ].reduce(applyIntegrationEvent, signIn)

    expect(run).toMatchObject({
      runId: "run-1",
      status: "running",
      progress: "Opening Google…",
      url: { url: "https://accounts.google.com/x", opened: true },
      prompt: { promptId: "p1", label: "Code", secret: false },
    })
  })

  it("adds output up", () => {
    const run = [
      { _tag: "output", text: "a\n" } as const,
      { _tag: "output", text: "b\n" } as const,
    ].reduce(applyIntegrationEvent, signIn)

    expect(run.output).toBe("a\nb\n")
  })

  it("ends with the outcome, dropping progress and any open prompt", () => {
    const waiting = applyIntegrationEvent(
      applyIntegrationEvent(signIn, { _tag: "progress", text: "Waiting" }),
      { _tag: "prompt", promptId: "p1", label: "Code", secret: false }
    )

    const run = applyIntegrationEvent(waiting, {
      _tag: "failed",
      message: "Wrong code.",
    })

    expect(run).toMatchObject({
      status: "failed",
      progress: null,
      prompt: null,
      outcome: "Wrong code.",
    })
  })
})

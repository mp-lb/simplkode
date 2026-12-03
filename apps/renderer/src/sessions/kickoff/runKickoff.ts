import type { PreparedRepos } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Fiber from "effect/Fiber"
import * as Stream from "effect/Stream"
import { callSessions } from "../../server/callSessions"
import type { SessionsConnection } from "../../server/SessionsConnection"
import { applyDraftLabels } from "./applyDraftLabels"
import { applySetupEvent } from "./applySetupEvent"
import type { KickoffInput } from "./KickoffInput"
import type { SetupJob } from "./SetupJob"
import { startStep } from "./startStep"

type Update = (change: (job: SetupJob) => SetupJob) => void

const startNow = (job: SetupJob): SetupJob => ({
  ...job,
  steps: job.steps.map((step) =>
    step.id === startStep.id ? { ...step, status: "running" } : step
  ),
})

const startFailed =
  (message: string) =>
  (job: SetupJob): SetupJob => ({
    ...job,
    phase: "failed",
    steps: job.steps.map((step) =>
      step.id === startStep.id
        ? { ...step, status: "failed", error: message }
        : step
    ),
  })

const started =
  (session: SessionId) =>
  (job: SetupJob): SetupJob => ({
    ...job,
    phase: "started",
    session,
    steps: job.steps.map((step) =>
      step.id === startStep.id ? { ...step, status: "done" } : step
    ),
  })

/** Follows the server's setup, folding its events into the job; null unless it ends ready. */
async function prepare(
  connection: SessionsConnection,
  input: KickoffInput,
  update: Update,
  onCancel: (cancel: () => void) => void
): Promise<PreparedRepos | null> {
  let prepared: PreparedRepos | null = null

  const fiber = Effect.runFork(
    connection.app
      .prepareSessionRepos({
        repoIds: input.repos.repoIds,
        worktrees: input.repos.worktrees,
      })
      .pipe(
        Stream.runForEach((event) =>
          Effect.sync(() => {
            if (event._tag === "ready") prepared = event.prepared
            update((job) => applySetupEvent(job, event))
          })
        )
      )
  )

  // Interrupting the call stops the server's setup, which cleans up after itself.
  onCancel(() => void Effect.runFork(Fiber.interrupt(fiber)))

  const exit = await Effect.runPromise(Fiber.await(fiber))

  if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
    console.error("Setting up the chat's repos failed", exit.cause)
    update((job) => ({
      ...job,
      phase: "failed",
      error: "The local server stopped answering. Try again.",
    }))
  }

  return prepared
}

/**
 * Kicks off a draft: the server gets its repos ready (worktrees and setup
 * commands), reporting each step, and only then does the session start,
 * working in the repos' folders, with instructions saying where they are,
 * and get the draft's labels.
 * Gives the new session, or null if a step failed or it was cancelled.
 */
export async function runKickoff(
  connection: SessionsConnection,
  input: KickoffInput,
  update: Update,
  onCancel: (cancel: () => void) => void
): Promise<SessionId | null> {
  const prepared = await prepare(connection, input, update, onCancel)

  if (!prepared) return null

  update(startNow)

  const result = await callSessions(
    connection.client.start({
      prompt: input.prompt,
      model: input.model,
      access: input.access,
      title: input.label,
      ...(prepared.instructions ? { instructions: prepared.instructions } : {}),
      ...(prepared.folders.length > 0 ? { folders: prepared.folders } : {}),
    })
  )

  if (!result.ok) {
    update(startFailed(result.message))

    return null
  }

  applyDraftLabels(connection, result.value, input.labels, prepared.repos)
  update(started(result.value))

  return result.value
}

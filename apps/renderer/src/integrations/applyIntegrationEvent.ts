import type { IntegrationEvent } from "@mp-lb/simplkode-app"
import type { IntegrationRun } from "./IntegrationRun"

/** Keeps a run's output to its last lines, so a chatty installer stays cheap to show. */
const MAX_OUTPUT = 20_000

/** A run, after one more of the server's events. */
export function applyIntegrationEvent(
  run: IntegrationRun,
  event: IntegrationEvent
): IntegrationRun {
  switch (event._tag) {
    case "started":
      return { ...run, runId: event.runId }
    case "progress":
      return { ...run, progress: event.text }
    case "output":
      return { ...run, output: (run.output + event.text).slice(-MAX_OUTPUT) }
    case "url":
      return { ...run, url: { url: event.url, opened: event.opened } }
    case "terminal":
      return {
        ...run,
        terminal: { command: event.command, opened: event.opened },
      }
    case "prompt":
      return {
        ...run,
        prompt: {
          promptId: event.promptId,
          label: event.label,
          secret: event.secret,
        },
      }
    case "done":
    case "failed":
      return {
        ...run,
        status: event._tag,
        progress: null,
        prompt: null,
        outcome: event.message,
      }
  }
}

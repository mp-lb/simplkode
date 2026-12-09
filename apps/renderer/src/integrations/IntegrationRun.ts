import type { IntegrationAction } from "@mp-lb/simplkode-app"

/** One action the integration center ran, or is running, and what it's said so far. */
export type IntegrationRun = {
  readonly action: IntegrationAction
  /** The button's text, such as "Sign in", to say what's running. */
  readonly label: string
  /** The server's id for the run, once it's started. */
  readonly runId: string | null
  readonly status: "running" | "done" | "failed" | "stopped"
  /** What it's doing now, while it runs. */
  readonly progress: string | null
  /** Command output, as it came. */
  readonly output: string
  readonly url: { readonly url: string; readonly opened: boolean } | null
  readonly terminal: {
    readonly command: string
    readonly opened: boolean
  } | null
  /** What it's waiting for the user to type in. */
  readonly prompt: {
    readonly promptId: string
    readonly label: string
    readonly secret: boolean
  } | null
  /** How it ended, for the user. */
  readonly outcome: string | null
  /** When it was asked for and when it ended (null while it runs), as epoch ms. */
  readonly startedAt: number
  readonly finishedAt: number | null
}

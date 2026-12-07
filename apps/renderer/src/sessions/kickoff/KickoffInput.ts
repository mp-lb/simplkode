import type { Access, ModelChoice, Prompt } from "@mp-lb/simplkode-sessions"
import type { DraftLabels } from "../drafts/DraftHeader"
import type { RepoSelection } from "../repos/RepoSelection"

/** Everything a draft kicks off with: its prompt, agent, label, repos and labels. */
export type KickoffInput = {
  /** The chat's title. */
  readonly label: string
  readonly prompt: Prompt
  readonly model: ModelChoice
  readonly access: Access
  readonly repos: RepoSelection
  readonly labels: DraftLabels
}

import type { Access, ModelChoice, Prompt } from "@mp-lb/simplcode-sessions"
import type { DraftLabels } from "../drafts/DraftHeader"
import type { RepoSelection } from "../repos/lastReposAtom"

/** Everything a draft kicks off with: its prompt, agent, repos and labels. */
export type KickoffInput = {
  readonly prompt: Prompt
  readonly model: ModelChoice
  readonly access: Access
  readonly repos: RepoSelection
  readonly labels: DraftLabels
}

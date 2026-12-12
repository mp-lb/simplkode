import { AddReposStep } from "./addRepos/AddReposStep"
import { AddReposSummary } from "./addRepos/AddReposSummary"
import { AgentsStep } from "./agents/AgentsStep"
import { AgentsSummary } from "./agents/AgentsSummary"
import { AppearanceStep } from "./appearance/AppearanceStep"
import { AppearanceSummary } from "./appearance/AppearanceSummary"
import type { OnboardingStep } from "./OnboardingStep"
import { PreparationStep } from "./preparation/PreparationStep"
import { PreparationSummary } from "./preparation/PreparationSummary"
import { RemoteControlStep } from "./remote/RemoteControlStep"
import { RemoteControlSummary } from "./remote/RemoteControlSummary"
import { ReposFolderStep } from "./reposFolder/ReposFolderStep"
import { ReposFolderSummary } from "./reposFolder/ReposFolderSummary"
import { ShortcutsStep } from "./shortcuts/ShortcutsStep"
import { ShortcutsSummary } from "./shortcuts/ShortcutsSummary"

/**
 * Onboarding's blocks, in order. Each saves as it goes, so leaving early
 * keeps what's done. Remote control is last: it asks the most of you.
 */
export const onboardingSteps: ReadonlyArray<OnboardingStep> = [
  {
    id: "agents",
    title: "Connect a coding agent",
    description:
      "simplkode runs coding agents such as Claude Code. Install and sign in to at least one; you can add more later from Integrations.",
    Content: AgentsStep,
    Summary: AgentsSummary,
  },
  {
    id: "repos_folder",
    title: "Choose where your code lives",
    description:
      "Pick the default folder for your repos. simplkode looks for repos there and puts new ones in it. Agents can still work in folders anywhere.",
    Content: ReposFolderStep,
    Summary: ReposFolderSummary,
  },
  {
    id: "add_repos",
    title: "Add your repos",
    description:
      "Added repos can be handed to an agent when you start one, so it knows where to work.",
    Content: AddReposStep,
    Summary: AddReposSummary,
  },
  {
    id: "preparation",
    title: "Tell agents how to be prepared",
    description:
      "While you write a new agent's first message, simplkode names and tags it for you, so a long list stays easy to tell apart. These instructions say how. Change them any time in Settings.",
    Content: PreparationStep,
    Summary: PreparationSummary,
  },
  {
    id: "appearance",
    title: "Make it yours",
    description:
      "Pick how simplkode looks. Change it any time in Settings > General.",
    Content: AppearanceStep,
    Summary: AppearanceSummary,
  },
  {
    id: "shortcuts",
    title: "Pick your keyboard shortcuts",
    description:
      "simplkode has a lot of shortcuts, and they make you much quicker. Pro has a key for almost everything; Chill keeps to a few that are easy to remember. Press ⌘/ or Ctrl+/ any time to see them, and switch in Settings > General.",
    Content: ShortcutsStep,
    Summary: ShortcutsSummary,
  },
  {
    id: "remote_control",
    title: "Remote kontrol",
    description:
      "Use simplkode from your phone and your other computers. It needs a MAP Lab account. You can always sign in later from the toolbar.",
    Content: RemoteControlStep,
    Summary: RemoteControlSummary,
  },
]

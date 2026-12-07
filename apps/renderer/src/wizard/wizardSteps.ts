import { OrganizerSettings } from "../organizer/OrganizerSettings"
import { AgentsStep } from "./AgentsStep"
import { ReposStep } from "./ReposStep"
import { ShortcutsStep } from "./ShortcutsStep"

/** The setup wizard's steps, in order. Each sets its settings as you go. */
export const wizardSteps = [
  {
    id: "agents",
    title: "Coding agents",
    description:
      "Install and sign in to the agents simplkode runs. You need at least one; you can add more later from Integrations in the toolbar.",
    Content: AgentsStep,
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    description: "Pick how much you want to do from the keyboard.",
    Content: ShortcutsStep,
  },
  {
    id: "repos",
    title: "Repos",
    description:
      "Tell simplkode where your code lives, and add the repos it finds there.",
    Content: ReposStep,
  },
  {
    id: "preparation",
    title: "How should we prepare your agents?",
    description:
      "simplkode names and tags each new agent for you, so hundreds of them stay easy to tell apart. Pick a starting point, then make it your own.",
    Content: OrganizerSettings,
  },
] as const

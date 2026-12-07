import type { ComponentType } from "react"

/** One block of onboarding. */
export type OnboardingStep = {
  id: string
  title: string
  /** What the step is for, shown while it's open. */
  description: string
  /** The step itself; it calls `onDone` when the user moves on. */
  Content: ComponentType<{ onDone: () => void }>
  /** How it stands, in a few words, shown once it's done and folded. */
  Summary: ComponentType
}

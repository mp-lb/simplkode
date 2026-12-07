import type { ModelChoice } from "@mp-lb/simplkode-sessions"

/** A stable key for a model choice. */
export const modelChoiceKey = (choice: ModelChoice) =>
  `${choice.provider}:${choice.model}`

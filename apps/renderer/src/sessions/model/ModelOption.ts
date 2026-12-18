import type { Model, ModelChoice, ProviderId } from "@mp-lb/simplkode-sessions"

/** One model the picker offers: a provider and one of its models. */
export type ModelOption = {
  readonly settings?: Model["settings"]
  readonly key: string
  readonly choice: ModelChoice
  readonly providerId: ProviderId
  readonly title: string
  readonly description: string
  /** The provider's default model. */
  readonly isDefault: boolean
}

import type { ModelChoice, ProviderId } from "@mp-lb/simplcode-sessions"

/** One model the picker offers: a provider and one of its models. */
export type ModelOption = {
  readonly key: string
  readonly choice: ModelChoice
  readonly providerId: ProviderId
  readonly title: string
  readonly description: string
  /** The provider's default model. */
  readonly isDefault: boolean
}

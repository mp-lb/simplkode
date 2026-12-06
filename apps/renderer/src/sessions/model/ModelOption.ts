import type { ModelChoice } from "@mp-lb/simplcode-sessions"

/**
 * One model a picker offers: a provider and one of its models. `C` is what
 * picking it gives: an agent's model choice by default, or a quick chat's.
 */
export type ModelOption<C = ModelChoice> = {
  readonly key: string
  readonly choice: C
  /** Whose logo it shows (see `ProviderIcon`). */
  readonly providerId: string
  readonly title: string
  readonly description: string
  /** The provider's default model. */
  readonly isDefault: boolean
}

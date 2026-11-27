import type {
  ModelSelection,
  ProviderDriverKind,
} from "@mp-lb/simplcode-contracts"

/** One model the picker offers: a provider instance and one of its models. */
export type ModelOption = {
  readonly key: string
  readonly selection: ModelSelection
  readonly driverKind: ProviderDriverKind
  readonly title: string
  readonly description: string
  /** The agent's default model. */
  readonly isDefault: boolean
}

import type { ModelSelection } from "@mp-lb/simplcode-contracts"
import { providerModelKey } from "~/modelOrdering"

/** Identifies a model selection regardless of its options. */
export function modelOptionKey(
  selection: Pick<ModelSelection, "instanceId" | "model">
) {
  return providerModelKey(selection.instanceId, selection.model)
}

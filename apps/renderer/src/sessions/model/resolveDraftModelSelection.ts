import type { ModelSelection } from "@mp-lb/simplcode-contracts"
import type { ModelOption } from "./ModelOption"
import { modelOptionKey } from "./modelOptionKey"

/** The last picked model while it's still offered, else the first agent's default. */
export function resolveDraftModelSelection(
  options: ReadonlyArray<ModelOption>,
  last: ModelSelection | null
): ModelSelection | null {
  const lastKey = last ? modelOptionKey(last) : null

  return (
    options.find((option) => option.key === lastKey)?.selection ??
    options.find((option) => option.isDefault)?.selection ??
    options[0]?.selection ??
    null
  )
}

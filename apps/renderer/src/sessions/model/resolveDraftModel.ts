import type { ModelChoice } from "@mp-lb/simplkode-sessions"
import type { ModelOption } from "./ModelOption"
import { modelChoiceKey } from "./modelChoiceKey"

/** The last picked model while it's still offered, else the first provider's default. */
export function resolveDraftModel(
  options: ReadonlyArray<ModelOption>,
  last: ModelChoice | null
): ModelChoice | null {
  const lastKey = last ? modelChoiceKey(last) : null

  return (
    (options.some((option) => option.key === lastKey) ? last : null) ??
    options.find((option) => option.isDefault)?.choice ??
    options[0]?.choice ??
    null
  )
}

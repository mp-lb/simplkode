import type { QuickChatModelChoice } from "@mp-lb/simplcode-app"
import type { ModelOption } from "../../sessions/model/ModelOption"
import { quickChatModelKey } from "./quickChatModelKey"

/**
 * The model to ask: the first of `preferred` still on offer, else the first
 * model offered, else none.
 */
export function pickQuickChatModel(
  options: ReadonlyArray<ModelOption<QuickChatModelChoice>>,
  preferred: ReadonlyArray<QuickChatModelChoice | null>
): QuickChatModelChoice | null {
  for (const choice of preferred) {
    if (!choice) continue
    const key = quickChatModelKey(choice)
    if (options.some((option) => option.key === key)) return choice
  }

  return options[0]?.choice ?? null
}

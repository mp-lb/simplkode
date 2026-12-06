import type {
  QuickChatModelChoice,
  QuickChatProvider,
} from "@mp-lb/simplcode-app"
import type { ModelOption } from "../../sessions/model/ModelOption"
import { quickChatModelKey } from "./quickChatModelKey"

/**
 * Every model of every provider with a key. A model two providers offer
 * shows twice, each saying which provider it goes through.
 */
export function toQuickChatModelOptions(
  providers: ReadonlyArray<QuickChatProvider>
): ModelOption<QuickChatModelChoice>[] {
  return providers
    .filter((provider) => provider.hasKey)
    .flatMap((provider) =>
      provider.models.map((model) => {
        const choice = { provider: provider.id, model: model.id }

        return {
          key: quickChatModelKey(choice),
          choice,
          providerId: provider.id,
          title: model.name,
          description: `${provider.name} · ${model.id}`,
          isDefault: false,
        }
      })
    )
}

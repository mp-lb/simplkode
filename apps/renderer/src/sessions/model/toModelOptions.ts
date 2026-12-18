import type { Provider } from "@mp-lb/simplkode-sessions"
import type { ModelOption } from "./ModelOption"
import { modelChoiceKey } from "./modelChoiceKey"

/** The models of every ready provider, in the server's order. */
export function toModelOptions(
  providers: ReadonlyArray<Provider>
): ModelOption[] {
  return providers
    .filter((provider) => provider.status === "ready")
    .flatMap((provider) =>
      provider.models.map((model) => {
        const choice = { provider: provider.id, model: model.id }

        return {
          key: modelChoiceKey(choice),
          choice,
          settings: model.settings,
          providerId: provider.id,
          title: model.name,
          description: `${provider.name} · ${model.id}`,
          isDefault: model.isDefault,
        }
      })
    )
}

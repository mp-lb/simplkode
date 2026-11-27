import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import { useMemo } from "react"
import { getDisplayModelName } from "~/components/chat/providerIconUtils"
import { useEnvironmentSettings } from "~/hooks/useSettings"
import { getAppModelOptionsForInstance } from "~/modelSelection"
import {
  isProviderInstancePickerReady,
  isProviderInstancePickerVisible,
  providerInstanceEntriesFor,
} from "~/providerInstances"
import { useEnvironmentProviders } from "~/state/environments"
import type { ModelOption } from "./ModelOption"
import { modelOptionKey } from "./modelOptionKey"

/** The models of every ready agent on the server, in T3 Code's picker order. */
export function useModelOptions(environmentId: EnvironmentId): ModelOption[] {
  const providers = useEnvironmentProviders().get(environmentId)
  const settings = useEnvironmentSettings(environmentId)

  return useMemo(() => {
    const entries = providerInstanceEntriesFor(
      providers ?? [],
      settings,
      null
    ).filter(
      (entry) =>
        isProviderInstancePickerVisible(entry) &&
        isProviderInstancePickerReady(entry)
    )

    return entries.flatMap((entry) =>
      getAppModelOptionsForInstance(settings, entry)
        .filter((model) => !model.isUnavailable)
        .map((model) => {
          const selection = { instanceId: entry.instanceId, model: model.slug }

          return {
            key: modelOptionKey(selection),
            selection,
            driverKind: entry.driverKind,
            title: getDisplayModelName(model),
            description: `${entry.displayName} · ${model.slug}`,
            isDefault: model.isDefault === true,
          }
        })
    )
  }, [providers, settings])
}

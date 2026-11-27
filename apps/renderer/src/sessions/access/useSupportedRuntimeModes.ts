import type {
  EnvironmentId,
  ProviderInstanceId,
  RuntimeMode,
} from "@mp-lb/simplcode-contracts"
import { runtimeModeOptions } from "~/components/chat/runtimeModeConfig"
import { useEnvironmentProviders } from "~/state/environments"

/** The access modes the agent supports (all of them when it reports none). */
export function useSupportedRuntimeModes(
  environmentId: EnvironmentId,
  instanceId: ProviderInstanceId | null
): ReadonlyArray<RuntimeMode> {
  const providers = useEnvironmentProviders().get(environmentId)
  const supported = providers?.find(
    (provider) => provider.instanceId === instanceId
  )?.supportedRuntimeModes

  return supported && supported.length > 0
    ? runtimeModeOptions.filter((mode) => supported.includes(mode))
    : runtimeModeOptions
}

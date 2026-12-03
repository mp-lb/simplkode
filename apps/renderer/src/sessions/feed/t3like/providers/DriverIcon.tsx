import type { ProviderDriverKind } from "@mp-lb/simplcode-contracts"
import { ProviderIcon } from "../../../model/ProviderIcon"

/** Engine drivers named differently from Simplcode's providers. */
const providerIdByDriver: Record<string, string> = { claudeAgent: "claude" }

/**
 * A provider's logo, by the engine's driver kind. Stands in for T3's
 * ProviderInstanceIcon with Simplcode's own provider logos.
 */
export function DriverIcon({
  driver,
  className,
}: {
  driver: ProviderDriverKind
  className: string
}) {
  return (
    <ProviderIcon
      providerId={providerIdByDriver[driver] ?? driver}
      className={className}
    />
  )
}

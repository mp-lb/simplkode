import {
  defaultInstanceIdForDriver,
  PROVIDER_DISPLAY_NAMES,
  type ProviderDriverKind,
} from "@mp-lb/simplkode-contracts"

/**
 * The provider instances the feed knows before a run's provider session
 * exists, so a starting run names its provider ("Starting Claude"). T3's
 * client lists the server's instances; simplkode only uses each driver's
 * default instance, whose id is the driver's kind.
 */
export const defaultProviderDrivers = (
  Object.keys(PROVIDER_DISPLAY_NAMES) as ProviderDriverKind[]
).map((driver) => ({ instanceId: defaultInstanceIdForDriver(driver), driver }))

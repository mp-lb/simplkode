import { type ProviderDriverKind } from "@mp-lb/simplkode-contracts";

import { DriverIcon } from "../../providers/DriverIcon";

// Modified from T3 Code: simplkode's own provider logos, by driver (T3 looks
// the instance up in the environment's provider config for its branding).

/** The logo of the provider a run is waiting on, shown in place of the thinking icon. */
export function ProviderStartingIcon(props: { readonly driver: ProviderDriverKind }) {
  return <DriverIcon driver={props.driver} className="size-4" />;
}

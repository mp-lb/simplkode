import type * as Digest from "effect/crypto/Digest";
import type * as SecureRandom from "effect/crypto/SecureRandom";
import type { AppStoresShape } from "../../../app/AppStores.ts";
import type * as ProviderRegistry from "../../../provider/ProviderRegistry.ts";

/** What the draft tools work with. */
export interface DraftToolDeps {
  readonly stores: Pick<
    AppStoresShape,
    "drafts" | "repos" | "labels" | "pinnedTags"
  >;
  readonly providerRegistry: Pick<
    ProviderRegistry.ProviderRegistry["Service"],
    "getProviders"
  >;
  readonly digest: Digest.Digest["Service"];
  readonly random: SecureRandom.SecureRandom["Service"];
}

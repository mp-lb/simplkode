// Stub for T3 Code's apps/server/src/cloud/config.ts.
// Simplcode has no T3 cloud relay, so agent activity is never published.
// Grow this only as ported code needs more of the upstream interface.
import * as Effect from "effect/Effect";

import type * as ServerSecretStore from "../auth/ServerSecretStore.ts";

export const readAgentActivityPublishingActive = (
  _secrets: ServerSecretStore.ServerSecretStore["Service"],
): Effect.Effect<boolean> => Effect.succeed(false);

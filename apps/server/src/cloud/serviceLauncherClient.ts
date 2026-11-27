// Stub for T3 Code's apps/server/src/cloud/serviceLauncherClient.ts.
// Simplcode's server is never started by T3's boot-service launcher.
// Grow this only as ported code needs more of the upstream interface.
import * as Effect from "effect/Effect";

export const resolveServiceLauncherMode = () => Effect.succeed({ managed: false });

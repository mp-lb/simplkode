// Stub for T3 Code's apps/server/src/cloud/config.ts.
// Simplcode has no T3 cloud relay, so agent activity is never published.
// Grow this only as ported code needs more of the upstream interface.
import * as Effect from "effect/Effect";

import type * as ServerSecretStore from "../auth/ServerSecretStore.ts";

export const readAgentActivityPublishingActive = (
  _secrets: ServerSecretStore.ServerSecretStore["Service"],
): Effect.Effect<boolean> => Effect.succeed(false);

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type CLOUD_ENDPOINT_RUNTIME_CONFIG<_A = any, _B = any, _C = any, _D = any> = any;
export const CLOUD_ENDPOINT_RUNTIME_CONFIG: any = unsupportedExport("apps/server/src/cloud/config.ts", "CLOUD_ENDPOINT_RUNTIME_CONFIG");
export type RELAY_URL_SECRET<_A = any, _B = any, _C = any, _D = any> = any;
export const RELAY_URL_SECRET: any = unsupportedExport("apps/server/src/cloud/config.ts", "RELAY_URL_SECRET");
export type decodeRuntimeConfig<_A = any, _B = any, _C = any, _D = any> = any;
export const decodeRuntimeConfig: any = unsupportedExport("apps/server/src/cloud/config.ts", "decodeRuntimeConfig");

// Stub for T3 Code's apps/server/src/cloud/selfUpdate.ts.
// Simplcode's server updates with its desktop app. The capability check is
// copied unchanged. Grow this only as ported code needs more of the upstream
// interface.
import type { ServerSelfUpdateCapability } from "@mp-lb/simplcode-contracts";

export function resolveServerSelfUpdateCapability(input: {
  readonly desktopManaged: boolean;
  readonly launcherManaged: boolean;
}): ServerSelfUpdateCapability | null {
  if (input.desktopManaged) return "desktop-managed" as const;
  return input.launcherManaged ? ("boot-service" as const) : null;
}

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type ServerSelfUpdate<_A = any, _B = any, _C = any, _D = any> = any;
export const ServerSelfUpdate: any = unsupportedExport("apps/server/src/cloud/selfUpdate.ts", "ServerSelfUpdate");
export type layer<_A = any, _B = any, _C = any, _D = any> = any;
export const layer: any = emptyLayer;
export type updateProgressStream<_A = any, _B = any, _C = any, _D = any> = any;
export const updateProgressStream: any = unsupportedExport("apps/server/src/cloud/selfUpdate.ts", "updateProgressStream");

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

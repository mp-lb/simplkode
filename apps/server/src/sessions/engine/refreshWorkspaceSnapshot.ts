import type { ProviderInstanceId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";

/** Probes a provider's workspace snapshot (skills and slash commands) for `cwd`. */
export const refreshWorkspaceSnapshot = (input: {
  readonly instanceId: ProviderInstanceId;
  readonly cwd: string;
}) =>
  Effect.flatMap(ProviderRegistry.ProviderRegistry, (registry) =>
    registry.refreshWorkspaceSnapshot(input),
  );

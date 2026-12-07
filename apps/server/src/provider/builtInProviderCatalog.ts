import type { ProviderDriverKind, ProviderInstanceId, ServerProvider } from "@mp-lb/simplkode-contracts";
import type * as Stream from "effect/Stream";
import type { ManagedServerProvider } from "@mp-lb/simplkode-provider-core/server/snapshot";

export type ProviderSnapshotSource = {
  readonly instanceId: ProviderInstanceId;
  readonly driverKind: ProviderDriverKind;
  readonly getSnapshot: ManagedServerProvider["getSnapshot"];
  readonly refresh: ManagedServerProvider["refresh"];
  readonly streamChanges: Stream.Stream<ServerProvider>;
};

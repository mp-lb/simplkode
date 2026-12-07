// Split from T3 Code's apps/server/src/process/providerProcesses.ts: the reference providers
// read when they spawn a CLI. The server's layer (process/providerProcesses.ts) fills it in.
import * as Context from "effect/Context";

export const ProviderProcesses = Context.Reference<{
  readonly register?: (pid: number) => () => void;
  readonly hasOtherLiveOwner: boolean;
}>("simplkode/process/ProviderProcesses", { defaultValue: () => ({ hasOtherLiveOwner: false }) });

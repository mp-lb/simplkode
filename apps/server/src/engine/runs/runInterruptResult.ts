import type {
  ExecutionNode,
  ProviderThread,
  Run,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import type * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";

export function makeInterruptResultTurnItem(input: {
  readonly idAllocator: IdAllocator.IdAllocator["Service"];
  readonly run: Run;
  readonly rootNode: ExecutionNode;
  readonly providerThread: ProviderThread;
  readonly reason: string | undefined;
  readonly completedAt: DateTime.Utc;
}): TurnItem {
  return {
    id: input.idAllocator.derive.runSignalTurnItem({
      runId: input.run.id,
      signal: "interrupt-result",
    }),
    threadId: input.run.threadId,
    runId: input.run.id,
    nodeId: input.rootNode.id,
    providerThreadId: input.providerThread.id,
    providerTurnId: input.rootNode.providerTurnId,
    nativeItemRef: null,
    parentItemId: input.idAllocator.derive.runSignalTurnItem({
      runId: input.run.id,
      signal: "interrupt-request",
    }),
    ordinal: input.run.ordinal * 100 + 98,
    status: "interrupted",
    title: "Interrupted",
    startedAt: input.completedAt,
    completedAt: input.completedAt,
    updatedAt: input.completedAt,
    type: "run_interrupt_result",
    message: input.reason ?? "Stopped by the provider",
  };
}

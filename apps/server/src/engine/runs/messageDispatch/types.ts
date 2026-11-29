import type * as Ref from "effect/Ref";
import type {
  ConversationMessage,
  DomainEvent,
  EngineCommand,
  ExecutionNode,
  ModelSelection,
  ProviderThread,
  Run,
  RunAttempt,
  RunId,
} from "@mp-lb/simplcode-contracts";
import type { resolveMessageDispatch } from "../../commands/CommandPolicy.ts";
import type { PendingOrchestrationEffect } from "../../effects/EffectOutbox.ts";

// The steps of `message.dispatch` (see `../messageDispatch.ts`) pass these between them.

export type MessageDispatchCommand = Extract<EngineCommand, { readonly type: "message.dispatch" }>;

export interface DispatchRefs {
  readonly command: MessageDispatchCommand;
  readonly events: Ref.Ref<Array<DomainEvent>>;
  readonly effects: Ref.Ref<Array<PendingOrchestrationEffect>>;
}

export type DispatchMode = ReturnType<typeof resolveMessageDispatch>;

/** A running turn the dispatched message stops so it can go first in the queue. */
export interface QueuedRunStop {
  readonly runId: RunId;
  readonly reason: string;
  readonly skipsHeldQueue?: true;
}

/** How the message is delivered, and what it carries, once every dispatch rule has applied. */
export interface DispatchPlan {
  readonly dispatchMode: DispatchMode;
  readonly freshContext: boolean;
  readonly queuedRunStop: QueuedRunStop | undefined;
  readonly delegatedCompletion: ConversationMessage["delegatedCompletion"] | undefined;
  readonly notification: MessageDispatchCommand["notification"];
  readonly dispatchText: string;
  readonly steerWhenReadyRunId: RunId | undefined;
}

/** Where a message that starts or queues a run goes, and on which model. */
export interface RunPlacement {
  readonly activeProviderThread: ProviderThread | undefined;
  readonly activeRun: Run | undefined;
  readonly steerFollowUpSource: Run | undefined;
  /** The run the message queues behind, set only when it queues. */
  readonly queueBehindRun: Run | undefined;
  readonly startsOrQueuesRun: boolean;
  readonly followsThreadSelection: boolean;
  readonly modelSelection: ModelSelection;
}

/** The records a new run starts with. */
export interface NewRunRecords {
  readonly run: Run;
  readonly attempt: RunAttempt;
  readonly rootNode: ExecutionNode;
  readonly message: ConversationMessage;
}

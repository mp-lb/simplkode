import type * as Effect from "effect/Effect";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type {
  CheckpointScope,
  ContextHandoff,
  ExecutionNode,
  ProviderSessionId,
  ProviderThread,
  Run,
  RunAttempt,
  RunId,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import type { ProjectionStoreShape } from "../../storage/projections/ProjectionStore.ts";
import type { TurnStartRunControls } from "../turnStartRunControls.ts";

/** What a turn start reads about its thread. */
export type TurnStartProjection = Effect.Success<
  ReturnType<ProjectionStoreShape["getTurnStartContext"]>
>;

type TurnStartMessage = TurnStartProjection["messages"][number];

/** A start's request. */
export interface TurnStartInput {
  readonly threadId: ThreadId;
  readonly runId: RunId;
  readonly willRetry?: boolean;
}

/** A starting run with the projection state its start needs, and the message it sends. */
export interface StartingRun {
  readonly input: TurnStartInput;
  readonly projection: TurnStartProjection;
  readonly run: Run;
  readonly rootNode: ExecutionNode;
  readonly attempt: RunAttempt;
  readonly providerThread: ProviderThread;
  readonly providerSessionId: ProviderSessionId;
  readonly message: TurnStartMessage;
  readonly checkpointScope: CheckpointScope;
  readonly handoffs: ReadonlyArray<ContextHandoff>;
  readonly manualResume: boolean;
  readonly unsentResumeMessage: TurnStartMessage | undefined;
  readonly providerMessage: TurnStartMessage;
}

/** The run's controls and its resolved runtime policy. */
export interface RunSetup {
  readonly runControls: ReturnType<TurnStartRunControls["makeRunControls"]>;
  readonly resolvedRuntimePolicy: ProviderAdapter.ProviderAdapterRuntimePolicy;
}

/** The provider session the turn starts on. */
export interface OpenedSession {
  readonly session: ProviderAdapter.ProviderAdapterSessionRuntime;
  readonly opensFreshSession: boolean;
}

/** The text a turn sends with its prompt, and its context budget's cap. */
export interface PromptInputs {
  readonly userText: string;
  readonly slashCommand: boolean;
  readonly noteContinuation: boolean;
  readonly restartNote: string;
  readonly tokenCap: number;
}

/** Everything a start has resolved by the time it loads the provider thread. */
export type TurnStart = StartingRun & RunSetup & OpenedSession & PromptInputs;

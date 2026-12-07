import type * as DateTime from "effect/DateTime";
import type * as OpenCode2Client from "../OpenCode2Client.ts";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { OpenCodeEvent } from "@opencode/client/effect";
import type {
  AppThread,
  ExecutionNode,
  MessageId,
  ModelSelection,
  PlanId,
  ProviderFailure,
  ProviderRetry,
  ProviderThread,
  ProviderTurn,
  RunId,
  RuntimeRequest,
  Subagent,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type { BackgroundWorkReport } from "@mp-lb/simplkode-provider-core/server/notification";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { ModelRef } from "./models.ts";
import type { Rule, RulesPolicy } from "./permissions.ts";

export type EventOf<T extends OpenCodeEvent["type"]> = Extract<OpenCodeEvent, { readonly type: T }>;

type Tokens = EventOf<"session.step.ended">["data"]["tokens"];

export interface TurnOwner {
  readonly appThread: AppThread;
  readonly threadId: AppThread["id"];
  readonly runId: RunId | null;
  readonly runOrdinal: number;
  readonly rootNodeId: ProviderAdapter.ProviderAdapterTurnInput["rootNodeId"];
  readonly modelSelection: ModelSelection;
  readonly runtimePolicy: Pick<ProviderAdapter.ProviderAdapterRuntimePolicy, "cwd">;
}

export interface ActiveTurn {
  readonly input: TurnOwner;
  providerTurn: ProviderTurn;
  readonly texts: Map<string, OpenBlock>;
  /** The last assistant text this turn completed. */
  answer: string | undefined;
  /** The completed text no tool has followed yet, which ends the turn unless a steer lands. */
  closingText: OpenBlock | undefined;
  readonly tools: Map<string, { readonly name: string; input: Record<string, unknown> }>;
  readonly startedAt: Map<string, DateTime.Utc>;
  readonly ordinals: Map<string, number>;
  nextOrdinal: number;
  readonly usage: {
    input: number;
    cached: number;
    cacheWrite: number;
    output: number;
    reasoning: number;
  };
  // Steps OpenCode started; a step that ends without tokens leaves the total partial.
  startedSteps: number;
  // A reconnect dropped events, so steps may have ended unseen.
  missedEvents: boolean;
  steps: number;
  readonly models: Set<string>;
  lastStep: Tokens | undefined;
  before: string | null | undefined;
  compaction: { readonly nativeId: string; readonly startedAt: DateTime.Utc } | undefined;
  compactions: number;
  todoPlanId: PlanId | undefined;
  retry:
    | {
        readonly retry: ProviderRetry;
        readonly failure: ProviderFailure;
        readonly startedAt: DateTime.Utc;
      }
    | undefined;
  interrupted: boolean;
  unsent: boolean;
  readonly steers: Set<string>;
  readonly settledInbox: Set<string>;
  heldEnd: TurnTerminal | undefined;
  awaitingStart: boolean;
  /** Scope child tool IDs because model-generated IDs can repeat parent IDs. */
  readonly scope: string;
  usedSubagents: boolean;
}

export interface SubagentCall {
  readonly toolId: string;
  readonly nativeId: string;
  readonly state: ThreadState;
  readonly turn: ActiveTurn;
  readonly ordinal: number;
  readonly startedAt: DateTime.Utc;
  prompt: string;
  title: string | null;
  agent: string | undefined;
  model: string | null;
  background: boolean;
  /** The child's turn this call prompted or steered; unset until that turn starts. */
  run: number | undefined;
  /** That turn's last text once it ended, which OpenCode sends as the run's report. */
  answer: string | undefined;
  child: ThreadState | undefined;
  status: Subagent["status"];
  result: string | null;
  completedAt: DateTime.Utc | null;
}

export interface Wake {
  readonly messageId: MessageId | undefined;
  readonly events: Array<OpenCode2Client.OpenCode2StreamEvent>;
  running: boolean;
  readonly reports: Array<BackgroundWorkReport>;
  readonly detail: string | null;
  dropped: boolean;
  readonly after: string | undefined;
  readonly first: string | undefined;
  readonly children: Set<string>;
  /** Held shell launches whose end report arrived first; the report already cleared their status. */
  readonly ended: Map<
    string,
    { readonly status: "completed" | "failed" | "interrupted"; readonly exit?: number }
  >;
}

interface OpenBlock {
  readonly block: { readonly assistantMessageID: string; readonly ordinal: number };
  readonly kind: "text" | "reasoning";
  readonly startedAt: DateTime.Utc;
  text: string;
}

export interface ThreadState {
  readonly sessionId: string;
  providerThread: ProviderThread;
  publishedBackgroundWork?: boolean;
  sessionScopedBackground?: boolean;
  readonly imageJobs: Map<
    string,
    {
      readonly turn: ActiveTurn;
      readonly toolId: string;
      readonly tool: { readonly name: string; input: Record<string, unknown> };
      previewed: boolean;
      readonly path: string;
      readonly model: string;
      status: "running" | "completed" | "error" | "cancelled";
    }
  >;
  goalRevision: number;
  goalFresh: boolean;
  goalRefreshing: boolean;
  active: ActiveTurn | undefined;
  model: ModelRef | undefined;
  /** Locally ended but possibly live; consume its next execution end without settling a new turn. */
  unsettled: boolean;
  /** A late first start belongs to the failed prompt; only a subsequent start proves a lost end. */
  unsettledStarted: boolean;
  /** Execution starts seen; lets a check that awaited OpenCode notice a run that began meanwhile. */
  starts: number;
  directory: string;
  agent: string;
  title: string | undefined;
  rules: ReadonlyArray<Rule> | undefined;
  policy: RulesPolicy;
  readonly grants: Array<Rule>;
  readonly calls: Map<string, SubagentCall>;
  subagent:
    | {
        call: SubagentCall;
        readonly appThread: AppThread;
        turns: number;
        prompt: string | undefined;
        queued: string | undefined;
      }
    | undefined;
  readonly wakes: Array<Wake>;
  readonly reports: Map<
    string,
    {
      readonly inboxId: string;
      readonly childId: string;
      readonly report: BackgroundWorkReport;
      readonly text: string;
    }
  >;
  readonly stoppedChildren: Set<string>;
  readonly strandedSteers: Set<string>;
  /** Prompts other clients queued while no engine turn ran, shown once delivered; `leads` the next wake if no report preceded it. */
  readonly externalPrompts: Map<string, { readonly text: string; leads: boolean }>;
  mcp:
    | { readonly name: string; readonly directory: string; readonly credential: string }
    | undefined;
  instructions: string | undefined;
}

export type TurnTerminal =
  | { readonly status: "completed" | "interrupted" }
  | { readonly status: "failed"; readonly failure: ReturnType<typeof makeProviderFailure> };

export type NativeForm = EventOf<"form.created">["data"]["form"];

export interface PendingRequest {
  readonly request: RuntimeRequest;
  readonly item: TurnItem;
  readonly node: ExecutionNode;
  readonly state: ThreadState;
  readonly turn: ActiveTurn;
  readonly sessionId: string;
  answering: boolean;
  readonly native:
    | {
        readonly type: "permission";
        readonly id: string;
        readonly action: string;
        readonly resources: ReadonlyArray<string>;
        readonly save: ReadonlyArray<string>;
      }
    | { readonly type: "form"; readonly id: string; readonly form: NativeForm };
}

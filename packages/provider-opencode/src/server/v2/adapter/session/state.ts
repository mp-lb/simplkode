import type * as Shell from "@opencode/schema/shell";
import type * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Semaphore from "effect/Semaphore";
import * as KeyedLock from "@mp-lb/simplcode-shared/KeyedLock";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderSession, RunId, RuntimeRequestId } from "@mp-lb/simplcode-contracts";
import { compareSemverVersions } from "@mp-lb/simplcode-shared/semver";
import type { ActiveTurn, EventOf, PendingRequest, ThreadState, Wake } from "../sessionState.ts";
import { OpenCode2ProviderCapabilities } from "../capabilities.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";

/**
 * The session's records: its connection and client, threads, shells, pending requests, locks
 * and stream state.
 */
export const makeOpenCode2SessionState = Effect.fnUntraced(function* (ctx: OpenCode2SessionInput) {
  const { driver, host, initial, input, instanceId, nativeGoalSupportCell } = ctx;
  const connectionCell = { value: initial.connection };
  const supportsNativeGoals = () => compareSemverVersions(connectionCell.value.version, "2.2.5") >= 0;
  nativeGoalSupportCell.value = supportsNativeGoals();
  const clientCell = { value: connectionCell.value.client };
  const sessionScope = yield* Effect.scope;
  // Project config changes model limits; key by directory because this runtime serves all instance threads.
  const contextWindows = new Map<string, Map<string, number>>();
  const modelVariants = new Map<string, Map<string, ReadonlySet<string>>>();
  const now = yield* DateTime.now;
  const sessionCell: { value: ProviderSession } = { value: {
    id: input.providerSessionId,
    driver,
    providerInstanceId: instanceId,
    status: "ready",
    cwd: input.runtimePolicy.cwd ?? host.paths.cwd,
    model: input.modelSelection.model,
    capabilities: {
      ...OpenCode2ProviderCapabilities,
      turns: {
        ...OpenCode2ProviderCapabilities.turns,
        supportsNativeGoals: supportsNativeGoals(),
      },
    },
    createdAt: now,
    updatedAt: now,
    lastError: null,
  } };
  const events = yield* Queue.unbounded<ProviderAdapter.ProviderAdapterEvent, Cause.Done>();
  const threads = new Map<string, ThreadState>();
  const childOwners = new Map<string, ThreadState>();
  const announced = new Map<string, EventOf<"session.created">["data"]>();
  const strays = new Map<string, ThreadState>();
  const busy = new Set<string>();
  const pending = new Map<RuntimeRequestId, PendingRequest>();
  const lock = yield* Semaphore.make(1);
  const clearing = new Map<string, Deferred.Deferred<void>>();
  const stagedReverts = new Set<string>();
  const sessionGates = yield* KeyedLock.make<string>();

  const shellInfo = new Map<string, Shell.Info>();
  const shells = new Map<
    string,
    {
      state: ThreadState;
      turn?: ActiveTurn;
      toolId?: string;
      tool?: { name: string; input: Record<string, unknown> };
      command: string;
      running: boolean;
      stopping?: boolean;
      output: string;
      cursor: number;
      startedAt?: DateTime.Utc;
      recoveredRunId?: RunId | null;
      published?: boolean;
    }
  >();
  const replayingCell: { value: Wake | undefined } = { value: undefined };

  // Terminal events are volatile; reconnects lose events and restarted servers cannot end lost executions.
  const streamFailureCell: { value: string | undefined } = { value: undefined };
  const reconnectedCell = { value: yield* Deferred.make<void>() };

  const currentScopeCell = { value: initial.scope };
  return {
    connectionCell,
    supportsNativeGoals,
    clientCell,
    sessionScope,
    contextWindows,
    modelVariants,
    now,
    sessionCell,
    events,
    threads,
    childOwners,
    announced,
    strays,
    busy,
    pending,
    lock,
    clearing,
    stagedReverts,
    sessionGates,
    shellInfo,
    shells,
    replayingCell,
    streamFailureCell,
    reconnectedCell,
    currentScopeCell,
  };
});

export type OpenCode2SessionState = Effect.Success<ReturnType<typeof makeOpenCode2SessionState>>;

import type * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import type * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Semaphore from "effect/Semaphore";
import type * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderFailure, ProviderSession } from "@mp-lb/simplcode-contracts";
import { OPENCODE_PROVIDER } from "../constants.ts";
import { OpenCodeProviderCapabilities } from "../capabilities.ts";
import type {
  OpenCodeSubagentContext,
  OpenCodeThreadState,
  PendingOpenCodeRequest,
  TerminalTurnStatus,
} from "../sessionState.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";

/**
 * The session's records: its provider session, threads, requests, subagents and native session
 * ids.
 */
export const makeOpenCodeSessionState = Effect.fnUntraced(function* (
  ctx: OpenCodeSessionInput & OpenCodeSessionConnection,
) {
  const { cwd, input, options } = ctx;
  const now = yield* DateTime.now;
  const sessionEntityCell: { value: ProviderSession } = { value: {
    id: input.providerSessionId,
    driver: OPENCODE_PROVIDER,
    providerInstanceId: options.instanceId,
    status: "ready",
    cwd,
    model: input.modelSelection.model,
    capabilities: OpenCodeProviderCapabilities,
    createdAt: now,
    updatedAt: now,
    lastError: null,
  } };
  const events = yield* Queue.unbounded<ProviderAdapter.ProviderAdapterEvent, Cause.Done>();
  const nativeStreamFailureCell: { value: ProviderFailure | null } = { value: null };
  const threads = new Map<string, OpenCodeThreadState>();
  const variantCache: OpenCodeRuntime.OpenCodeVariantCache = new Map();
  const commandReceipts = new Map<string, Deferred.Deferred<void>>();
  const commandControllers = new Map<string, Set<AbortController>>();
  const pendingRequests = new Map<string, PendingOpenCodeRequest>();
  const pendingRequestsByNativeId = new Map<string, PendingOpenCodeRequest>();
  const subagentsByNativeItemId = new Map<string, OpenCodeSubagentContext>();
  const subagentsByChildSessionId = new Map<string, OpenCodeSubagentContext>();
  const relatedSessionOwners = new Map<string, OpenCodeThreadState>();
  // Busy children outlive parent settlement; keep their server open.
  const busySessionIds = new Set<string>();
  // A background task returns before its new child session reports busy.
  const unstartedSessionIds = new Set<string>();
  // A child can error before any turn of it is projected; its next idle settles the launch.
  const sessionErrorOutcomes = new Map<string, TerminalTurnStatus>();
  // Remember settled requests across routing retries to prevent resurrection; only recent IDs matter.
  const settledNativeRequestIds = new Set<string>();
  const pendingChildRequestRoutes = new Set<string>();
  // @effect-diagnostics-next-line abortControllerInEffect:off - Session closure aborts this stream independently of the creation fiber.
  const abortController = new AbortController();
  const closingCell = { value: false };
  const hasConnectedCell = { value: false };
  // Orders native events with turn installation, so a held wake replays before later events.
  const eventPermit = Semaphore.makeUnsafe(1);

  const inputProviderSessionId = input.providerSessionId;
  return {
    now,
    sessionEntityCell,
    events,
    nativeStreamFailureCell,
    threads,
    variantCache,
    commandReceipts,
    commandControllers,
    pendingRequests,
    pendingRequestsByNativeId,
    subagentsByNativeItemId,
    subagentsByChildSessionId,
    relatedSessionOwners,
    busySessionIds,
    unstartedSessionIds,
    sessionErrorOutcomes,
    settledNativeRequestIds,
    pendingChildRequestRoutes,
    abortController,
    closingCell,
    hasConnectedCell,
    eventPermit,
    inputProviderSessionId,
  };
});

export type OpenCodeSessionState = Effect.Success<ReturnType<typeof makeOpenCodeSessionState>>;

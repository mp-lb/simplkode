import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as AcpSessionRuntime from "../../AcpSessionRuntime.ts";
import { ACP_SESSION_MODE_OPTION_ID } from "../../sessionConfig.ts";
import { readNegotiatedFlag } from "../capabilities.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";

/** Publishing the session's configuration: its models, modes and commands, and compaction. */
export const makeAcpSessionConfiguration = (ctx: AcpSessionInput & AcpSessionState) => {
  const {
    activeSessionSetup,
    agentRequests,
    agentWorkCell,
    compactionMarkers,
    completedCompactionIds,
    continuationRequests,
    defersFinalizeForBackgroundWorkCell,
    flavor,
    followsAgentWorkStateCell,
    lastPublishedCatalogKey,
    nativeChildren,
    postSettleContinuationEnabledCell,
    rootForegroundWorkCell,
    runtimeCell,
    sessionConfigurationPublishPermit,
  } = ctx;
  const resetPublishedCatalogKey = Ref.update(lastPublishedCatalogKey, (current) => ({
    epoch: current.epoch + 1,
    key: null,
  }));
  // Per-update session config publication shares the enclosing session update/config span.
  const publishSessionConfiguration = Effect.fnUntraced(function* (
    targetRuntime: AcpSessionRuntime.AcpSessionRuntime["Service"],
  ) {
    const onSessionConfigurationUpdate = flavor.onSessionConfigurationUpdate;
    if (onSessionConfigurationUpdate === undefined) return;
    yield* sessionConfigurationPublishPermit.withPermit(
      Effect.gen(function* () {
        const { epoch, key } = yield* Ref.get(lastPublishedCatalogKey);
        const configOptions = yield* targetRuntime.getConfigOptions;
        const modeState = yield* targetRuntime.getModeState;
        const modelState = (yield* Ref.get(activeSessionSetup))?.sessionSetupResult.models;
        const nextKey = yield* onSessionConfigurationUpdate(
          configOptions,
          modeState,
          modelState,
          { lastCatalogKey: key },
        );
        if (nextKey === null || typeof nextKey === "string") {
          yield* Ref.update(lastPublishedCatalogKey, (current) =>
            current.epoch === epoch ? { epoch, key: nextKey } : current,
          );
        }
      }),
    );
  });
  const setActiveSessionSetup = Effect.fnUntraced(function* (
    setup: AcpSessionRuntime.AcpSessionRuntimeStartResult,
  ) {
    followsAgentWorkStateCell.value =
      flavor.followAgentWorkState === true &&
      continuationRequests !== undefined &&
      setup.initializeResult.protocolVersion === 2;
    postSettleContinuationEnabledCell.value =
      continuationRequests !== undefined &&
      readNegotiatedFlag(flavor.enablePostSettleContinuation, setup.initializeResult);
    defersFinalizeForBackgroundWorkCell.value = readNegotiatedFlag(
      flavor.deferFinalizeForBackgroundWork,
      setup.initializeResult,
    );
    agentWorkCell.value = null;
    rootForegroundWorkCell.value = undefined;
    agentRequests.clear();
    nativeChildren.clear();
    yield* Ref.set(activeSessionSetup, setup);
    yield* resetPublishedCatalogKey;
  });
  const readModes = Effect.gen(function* () {
    const modes = new Map<string, string>();
    for (const option of yield* runtimeCell.value.getConfigOptions) {
      if (
        option.type === "select" &&
        (option.category === "mode" || option.category === "collaboration_mode")
      ) {
        modes.set(option.id, option.currentValue);
      }
    }
    const modeId = (yield* runtimeCell.value.getModeState)?.currentModeId;
    if (modeId !== undefined && !modes.has(ACP_SESSION_MODE_OPTION_ID)) {
      modes.set(ACP_SESSION_MODE_OPTION_ID, modeId);
    }
    return modes;
  });
  // The next prompt in a compacted session resends the runtime notes.
  // Only root sessions get prompts, so a marker on a child session is never read.
  const markSessionCompacted = Effect.fn("AcpAdapter.markSessionCompacted")(function* (
    sessionId: string,
    compactionId?: string,
  ) {
    if (compactionId !== undefined) {
      const key = `${sessionId}\u0000${compactionId}`;
      const alreadyMarked = yield* Ref.modify(
        completedCompactionIds,
        (current): [boolean, Set<string>] =>
          current.has(key) ? [true, current] : [false, new Set(current).add(key)],
      );
      if (alreadyMarked) return;
    }
    yield* Ref.update(compactionMarkers, (current) =>
      new Map(current).set(sessionId, Symbol()),
    );
  });
  const compactsContext =
    flavor.supportsCompaction === true ||
    flavor.compactSession !== undefined ||
    flavor.compactViaAdvertisedCommand === true;
  return {
    resetPublishedCatalogKey,
    publishSessionConfiguration,
    setActiveSessionSetup,
    readModes,
    markSessionCompacted,
    compactsContext,
  };
};

export type AcpSessionConfiguration = ReturnType<typeof makeAcpSessionConfiguration>;

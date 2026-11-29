// Split from T3 Code's ClaudeAdapterV2.ts. createClaudeAdapterV2 builds the adapter here;
// adapter/ holds its helpers by concern (query runner and options, permissions, attachments,
// tools, subagents, approvals, results, tasks), adapterContext.ts what every session shares, and
// adapter/session/ the factories openSession chains to build one session, each from what the
// earlier ones made.
import * as HostProcess from "@mp-lb/simplcode-shared/HostProcess";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as ProviderInstallationGate from "@mp-lb/simplcode-provider-core/server/ProviderInstallationGate";
import * as ProviderHost from "@mp-lb/simplcode-provider-core/server/ProviderHost";
import type * as McpProviderSessions from "@mp-lb/simplcode-provider-core/server/McpProviderSessions";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import * as ProviderContinuationRequests from "@mp-lb/simplcode-provider-core/server/ProviderContinuationRequests";
import { ClaudeSettings } from "@mp-lb/simplcode-contracts";
import { resolveClaudeSdkExecutablePath } from "./ClaudeExecutable.ts";
import { expandHomePath } from "@mp-lb/simplcode-provider-core/server/pathExpansion";
import { makeClaudeEnvironment, mergeClaudeProcessEnvironment } from "./ClaudeHome.ts";
import {
  turnScopedSelectionTransition,
} from "@mp-lb/simplcode-provider-core/server/selectionTransition";
import type { ProviderDriverCreateInput } from "@mp-lb/simplcode-provider-core/server/driver";
import { ClaudeAgentSdkQueryRunner } from "./adapter/queryTypes.ts";
import { CLAUDE_PROVIDER } from "./adapter/constants.ts";
import { ClaudeProviderCapabilitiesV2 } from "./adapter/capabilities.ts";
import type { ClaudeAdapterV2Options } from "./adapter/options.ts";
import { makeClaudeAdapterContext } from "./adapter/adapterContext.ts";
import { makeClaudeSessionState } from "./adapter/session/state.ts";
import { makeClaudeSessionMonitors } from "./adapter/session/monitors.ts";
import { makeClaudeSessionEvents } from "./adapter/session/events.ts";
import { makeClaudeSessionQueryPolicy } from "./adapter/session/queryPolicy.ts";
import { makeClaudeSessionWakeReports } from "./adapter/session/wakeReports.ts";
import { makeClaudeSessionBackgroundTasks } from "./adapter/session/backgroundTasks.ts";
import { makeClaudeSessionRetries } from "./adapter/session/retries.ts";
import { makeClaudeSessionToolCalls } from "./adapter/session/toolCalls.ts";
import { makeClaudeSessionSubagentTranscripts } from "./adapter/session/subagentTranscripts.ts";
import { makeClaudeSessionWorkflow } from "./adapter/session/workflow.ts";
import { makeClaudeSessionSubagents } from "./adapter/session/subagents.ts";
import { makeClaudeSessionAssistantText } from "./adapter/session/assistantText.ts";
import { makeClaudeSessionTranscripts } from "./adapter/session/transcripts.ts";
import { makeClaudeSessionTurns } from "./adapter/session/turns.ts";
import { makeClaudeSessionStop } from "./adapter/session/stop.ts";
import { makeClaudeSessionWatchdogs } from "./adapter/session/watchdogs.ts";
import { makeClaudeSessionGoals } from "./adapter/session/goals.ts";
import { makeClaudeSessionPlans } from "./adapter/session/plans.ts";
import { makeClaudeSessionToolCallStarts } from "./adapter/session/toolCallStarts.ts";
import { makeClaudeSessionMcp } from "./adapter/session/mcp.ts";
import { makeClaudeSessionWakes } from "./adapter/session/wakes.ts";
import { makeClaudeSessionRoster } from "./adapter/session/roster.ts";
import { makeClaudeSessionSdkMessageFrame } from "./adapter/session/sdkMessageFrame.ts";
import { makeClaudeSessionRouting } from "./adapter/session/routing.ts";
import { makeClaudeSessionApprovals } from "./adapter/session/approvals.ts";
import { makeClaudeSessionQuery } from "./adapter/session/query.ts";
import { makeClaudeSessionStartTurn } from "./adapter/session/startTurn.ts";
import { makeClaudeSessionSteer } from "./adapter/session/steer.ts";
import { makeClaudeSessionRuntime } from "./adapter/session/runtime.ts";
export {
  CLAUDE_DEFAULT_INSTANCE_ID,
  CLAUDE_PROVIDER,
  CLAUDE_QUERY_ENDED_BEFORE_TURN_DETAIL,
} from "./adapter/constants.ts";
export { ClaudeProviderCapabilitiesV2 } from "./adapter/capabilities.ts";
export {
  ClaudeAgentSdkQueryRunner,
  type ClaudeAgentSdkQueryOpenInput,
  type ClaudeAgentSdkQueryOptions,
  type ClaudeAgentSdkQuerySession,
  type ClaudeAgentSdkSubagentLookupInput,
} from "./adapter/queryTypes.ts";
export {
  ClaudeAgentSdkQueryRunnerError,
  ClaudeAppendSystemPromptFileError,
  ClaudeBackgroundWorkBlocksQueryReplacementError,
} from "./adapter/errors.ts";
export { layerQueryRunner } from "./adapter/queryRunner.ts";
export { CLAUDE_PLAN_MODE_TOOLS } from "./adapter/queryOptions.ts";
export { readClaudeLaunchArgSettings } from "./adapter/launchArgs.ts";
export { resolveClaudeModeAvailability } from "./adapter/runtimePolicy.ts";

const makeClaudeAdapterV2 = Effect.fn("makeClaudeAdapterV2")(function* (
  adapterOptions: ClaudeAdapterV2Options,
) {
  const adapter = yield* makeClaudeAdapterContext(adapterOptions);
  return ProviderAdapter.ProviderAdapterV2.of({
    instanceId: adapterOptions.instanceId,
    driver: CLAUDE_PROVIDER,
    getCapabilities: Effect.fn("ClaudeAdapterV2.getCapabilities")(function () {
      return Effect.succeed(ClaudeProviderCapabilitiesV2);
    }),
    planSelectionTransition: Effect.fn("ClaudeAdapterV2.planSelectionTransition")(function () {
      return Effect.succeed(turnScopedSelectionTransition());
    }),
    openSession: Effect.fn("ClaudeAdapterV2.openSession")(
      function* (input: ProviderAdapter.ProviderAdapterV2OpenSessionInput) {
        const ctx0 = { ...adapter, input };
        const ctx1 = { ...ctx0, ...(yield* makeClaudeSessionState(ctx0)) };
        const ctx2 = { ...ctx1, ...(makeClaudeSessionMonitors(ctx1)) };
        const ctx3 = { ...ctx2, ...(makeClaudeSessionEvents(ctx2)) };
        const ctx4 = { ...ctx3, ...(makeClaudeSessionQueryPolicy(ctx3)) };
        const ctx5 = { ...ctx4, ...(makeClaudeSessionWakeReports(ctx4)) };
        const ctx6 = { ...ctx5, ...(makeClaudeSessionBackgroundTasks(ctx5)) };
        const ctx7 = { ...ctx6, ...(makeClaudeSessionRetries(ctx6)) };
        const ctx8 = { ...ctx7, ...(makeClaudeSessionToolCalls(ctx7)) };
        const ctx9 = { ...ctx8, ...(makeClaudeSessionSubagentTranscripts(ctx8)) };
        const ctx10 = { ...ctx9, ...(makeClaudeSessionWorkflow(ctx9)) };
        const ctx11 = { ...ctx10, ...(makeClaudeSessionSubagents(ctx10)) };
        const ctx12 = { ...ctx11, ...(yield* makeClaudeSessionAssistantText(ctx11)) };
        const ctx13 = { ...ctx12, ...(makeClaudeSessionTranscripts(ctx12)) };
        const ctx14 = { ...ctx13, ...(makeClaudeSessionTurns(ctx13)) };
        const ctx15 = { ...ctx14, ...(makeClaudeSessionStop(ctx14)) };
        const ctx16 = { ...ctx15, ...(makeClaudeSessionWatchdogs(ctx15)) };
        const ctx17 = { ...ctx16, ...(makeClaudeSessionGoals(ctx16)) };
        const ctx18 = { ...ctx17, ...(makeClaudeSessionPlans(ctx17)) };
        const ctx19 = { ...ctx18, ...(makeClaudeSessionToolCallStarts(ctx18)) };
        const ctx20 = { ...ctx19, ...(makeClaudeSessionMcp(ctx19)) };
        const ctx21 = { ...ctx20, ...(makeClaudeSessionWakes(ctx20)) };
        const ctx22 = { ...ctx21, ...(makeClaudeSessionRoster(ctx21)) };
        const ctx23 = { ...ctx22, ...(makeClaudeSessionSdkMessageFrame(ctx22)) };
        const ctx24 = { ...ctx23, ...(makeClaudeSessionRouting(ctx23)) };
        const ctx25 = { ...ctx24, ...(makeClaudeSessionApprovals(ctx24)) };
        const ctx26 = { ...ctx25, ...(makeClaudeSessionQuery(ctx25)) };
        const ctx27 = { ...ctx26, ...(makeClaudeSessionStartTurn(ctx26)) };
        const ctx28 = { ...ctx27, ...(makeClaudeSessionSteer(ctx27)) };
        const ctx29 = { ...ctx28, ...(yield* makeClaudeSessionRuntime(ctx28)) };
        return ctx29.runtime;
      },
      (effect, input) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterOpenSessionError({
                driver: CLAUDE_PROVIDER,
                providerSessionId: input.providerSessionId,
                cause,
              }),
          ),
        ),
    ),
  });
});

export type ClaudeAdapterV2DriverEnv =
  | ChildProcessSpawner.ChildProcessSpawner
  | ClaudeAgentSdkQueryRunner
  | SecureRandom.SecureRandom
  | FileSystem.FileSystem
  | IdAllocator.IdAllocatorV2
  | McpProviderSessions.McpProviderSessions
  | Path.Path
  | ProviderInstallationGate.ProviderInstallationGate
  | ProviderHost.ProviderHost;

export const createClaudeAdapterV2 = Effect.fn("ClaudeAdapterV2Driver.create")(
  function* (
    input: ProviderDriverCreateInput<ClaudeSettings>,
    hooks: Pick<
      ClaudeAdapterV2Options,
      "scopedLimitNames" | "onUsageLimits" | "onSessionInit" | "modelCatalog" | "routeModelCatalog"
    > = {},
  ) {
    const { instanceId, environment, enabled, config } = input;
    const fileSystem = yield* FileSystem.FileSystem;
    const hostEnvironment = yield* HostProcess.Environment;
    const idAllocator = yield* IdAllocator.IdAllocatorV2;
    const queryRunner = yield* ClaudeAgentSdkQueryRunner;
    const host = yield* ProviderHost.ProviderHost;
    const continuationRequests = yield* ProviderContinuationRequests.ProviderContinuationRequests;
    const installationGate = yield* ProviderInstallationGate.ProviderInstallationGate;
    const baseEnvironment = yield* mergeClaudeProcessEnvironment(
      config,
      environment,
      hostEnvironment,
    );
    const claudeEnvironment = yield* makeClaudeEnvironment(config, baseEnvironment);
    const path = yield* Path.Path;
    const random = yield* SecureRandom.SecureRandom;
    const binaryPath = yield* resolveClaudeSdkExecutablePath(
      expandHomePath(config.binaryPath, yield* HostProcess.HomeDirectory),
      claudeEnvironment,
    );
    return yield* makeClaudeAdapterV2({
      instanceId,
      settings: { ...config, enabled, binaryPath },
      environment: claudeEnvironment,
      attachmentsDir: host.paths.attachmentsDir,
      resolveAttachmentPath: host.resolveAttachmentPath,
      resolveExtractedTextPath: host.resolveExtractedTextPath,
      serverSettings: host.settings,
      fileSystem,
      path,
      random,
      idAllocator,
      queryRunner,
      continuationRequests,
      installationGate,
      ...hooks,
    });
  },
  (effect, input, _hooks) =>
    effect.pipe(
      Effect.mapError(
        (cause) =>
          new ProviderAdapter.ProviderAdapterDriverCreateError({
            driver: CLAUDE_PROVIDER,
            instanceId: input.instanceId,
            detail: "Failed to create Claude Agent SDK adapter.",
            cause,
          }),
      ),
    ),
);

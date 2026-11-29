// @effect-diagnostics nodeBuiltinImport:off
// Split from T3 Code's packages/provider-acp/src/server/adapter.ts. makeAcpAdapter builds the
// adapter here; adapter/ holds its helpers by concern (the flavor contract, capabilities, prompts,
// tools and tool results, approvals, wakes, subagents), adapterContext.ts what every session
// shares, and adapter/session/ the factories openSession chains to build one session, each from
// what the earlier ones made.
import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { acpSelectionTransition } from "@mp-lb/simplcode-provider-core/server/selectionTransition";
import type { AcpAdapterOptions } from "./adapter/options.ts";
import { makeAcpAdapterContext } from "./adapter/adapterContext.ts";
import { makeAcpSessionIds } from "./adapter/session/ids.ts";
import { makeAcpSessionTerminals } from "./adapter/session/terminals.ts";
import { makeAcpSessionState } from "./adapter/session/state.ts";
import { makeAcpSessionConfiguration } from "./adapter/session/configuration.ts";
import { makeAcpSessionTransport } from "./adapter/session/transport.ts";
import { makeAcpSessionBackgroundTasks } from "./adapter/session/backgroundTasks.ts";
import { makeAcpSessionEvents } from "./adapter/session/events.ts";
import { makeAcpSessionSubagentTranscripts } from "./adapter/session/subagentTranscripts.ts";
import { makeAcpSessionSubagents } from "./adapter/session/subagents.ts";
import { makeAcpSessionBackgroundWork } from "./adapter/session/backgroundWork.ts";
import { makeAcpSessionToolOutput } from "./adapter/session/toolOutput.ts";
import { makeAcpSessionWakes } from "./adapter/session/wakes.ts";
import { makeAcpSessionAssistantText } from "./adapter/session/assistantText.ts";
import { makeAcpSessionNativeChildren } from "./adapter/session/nativeChildren.ts";
import { makeAcpSessionTurns } from "./adapter/session/turns.ts";
import { makeAcpSessionIdle } from "./adapter/session/idle.ts";
import { makeAcpSessionAgentRequests } from "./adapter/session/agentRequests.ts";
import { makeAcpSessionPlans } from "./adapter/session/plans.ts";
import { makeAcpSessionHistory } from "./adapter/session/history.ts";
import { makeAcpSessionAgentTerminals } from "./adapter/session/agentTerminals.ts";
import { makeAcpSessionToolCalls } from "./adapter/session/toolCalls.ts";
import { makeAcpSessionCarryover } from "./adapter/session/carryover.ts";
import { makeAcpSessionUpdates } from "./adapter/session/updates.ts";
import { makeAcpSessionApprovals } from "./adapter/session/approvals.ts";
import { makeAcpSessionRuntimeHandlers } from "./adapter/session/runtimeHandlers.ts";
import { makeAcpSessionRuntimeProcess } from "./adapter/session/runtimeProcess.ts";
import { makeAcpSessionOpen } from "./adapter/session/open.ts";
import { makeAcpSessionDeferredFinalize } from "./adapter/session/deferredFinalize.ts";
import { makeAcpSessionPromptInactivity } from "./adapter/session/promptInactivity.ts";
import { makeAcpSessionAttachments } from "./adapter/session/attachments.ts";
import { makeAcpSessionStartTurn } from "./adapter/session/startTurn.ts";
import { makeAcpSessionRuntime } from "./adapter/session/runtime.ts";
export {
  type AcpAdapterFlavor,
  type AcpAdapterRuntimeInput,
  type AcpSubagentTranscriptEntry,
} from "./adapter/flavor.ts";
export { AcpProviderCapabilities } from "./adapter/capabilities.ts";
export { acpToolCallDiffPatch } from "./adapter/toolResults.ts";

export const makeAcpAdapter = Effect.fn("makeAcpAdapter")(function* (
  options: AcpAdapterOptions,
) {
  const adapter = yield* makeAcpAdapterContext(options);
  const { driver, flavor, readCapabilities } = adapter;
  return ProviderAdapter.ProviderAdapter.of({
    instanceId: options.instanceId,
    driver,
    checksVersionAtHandshake: flavor.checksVersionAtHandshake === true,
    getCapabilities: Effect.fn("AcpAdapter.getCapabilities")(function* () {
      return yield* readCapabilities;
    }),
    planSelectionTransition: Effect.fn("AcpAdapter.planSelectionTransition")(function (input) {
      return Effect.succeed(acpSelectionTransition(input));
    }),
    openSession: Effect.fn("AcpAdapter.openSession")(
      function* (input: ProviderAdapter.ProviderAdapterOpenSessionInput) {
        const ctx0 = { ...adapter, input };
        const ctx1 = { ...ctx0, ...(yield* makeAcpSessionIds(ctx0)) };
        const ctx2 = { ...ctx1, ...(yield* makeAcpSessionTerminals(ctx1)) };
        const ctx3 = { ...ctx2, ...(yield* makeAcpSessionState(ctx2)) };
        const ctx4 = { ...ctx3, ...(makeAcpSessionConfiguration(ctx3)) };
        const ctx5 = { ...ctx4, ...(makeAcpSessionTransport(ctx4)) };
        const ctx6 = { ...ctx5, ...(makeAcpSessionBackgroundTasks(ctx5)) };
        const ctx7 = { ...ctx6, ...(makeAcpSessionEvents(ctx6)) };
        const ctx8 = { ...ctx7, ...(makeAcpSessionSubagentTranscripts(ctx7)) };
        const ctx9 = { ...ctx8, ...(makeAcpSessionSubagents(ctx8)) };
        const ctx10 = { ...ctx9, ...(makeAcpSessionBackgroundWork(ctx9)) };
        const ctx11 = { ...ctx10, ...(makeAcpSessionToolOutput()) };
        const ctx12 = { ...ctx11, ...(makeAcpSessionWakes(ctx11)) };
        const ctx13 = { ...ctx12, ...(makeAcpSessionAssistantText(ctx12)) };
        const ctx14 = { ...ctx13, ...(makeAcpSessionNativeChildren(ctx13)) };
        const ctx15 = { ...ctx14, ...(makeAcpSessionTurns(ctx14)) };
        const ctx16 = { ...ctx15, ...(makeAcpSessionIdle(ctx15)) };
        const ctx17 = { ...ctx16, ...(makeAcpSessionAgentRequests(ctx16)) };
        const ctx18 = { ...ctx17, ...(makeAcpSessionPlans(ctx17)) };
        const ctx19 = { ...ctx18, ...(makeAcpSessionHistory(ctx18)) };
        const ctx20 = { ...ctx19, ...(makeAcpSessionAgentTerminals(ctx19)) };
        const ctx21 = { ...ctx20, ...(makeAcpSessionToolCalls(ctx20)) };
        const ctx22 = { ...ctx21, ...(makeAcpSessionCarryover(ctx21)) };
        const ctx23 = { ...ctx22, ...(makeAcpSessionUpdates(ctx22)) };
        const ctx24 = { ...ctx23, ...(makeAcpSessionApprovals(ctx23)) };
        const ctx25 = { ...ctx24, ...(makeAcpSessionRuntimeHandlers(ctx24)) };
        const ctx26 = { ...ctx25, ...(makeAcpSessionRuntimeProcess(ctx25)) };
        const ctx27 = { ...ctx26, ...(yield* makeAcpSessionOpen(ctx26)) };
        const ctx28 = { ...ctx27, ...(makeAcpSessionDeferredFinalize(ctx27)) };
        const ctx29 = { ...ctx28, ...(makeAcpSessionPromptInactivity(ctx28)) };
        const ctx30 = { ...ctx29, ...(makeAcpSessionAttachments(ctx29)) };
        const ctx31 = { ...ctx30, ...(makeAcpSessionStartTurn(ctx30)) };
        const ctx32 = { ...ctx31, ...(yield* makeAcpSessionRuntime(ctx31)) };
        return ctx32.sessionRuntime;
      },
      (effect, input) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterOpenSessionError({
                driver,
                providerSessionId: input.providerSessionId,
                ...(flavor.requiresSignIn?.(cause) === true ? { requiresSignIn: true } : {}),
                cause,
              }),
          ),
        ),
    ),
  });
});

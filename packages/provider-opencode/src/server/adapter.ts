// Split from T3 Code's packages/provider-opencode/src/server/adapter.ts. makeOpenCodeAdapter
// builds the adapter here; adapter/ holds its helpers by concern (capabilities, session state
// types, token usage, prompt admission, the protocol log, permissions, tools, threads, errors),
// adapterContext.ts what every session shares, and adapter/session/ the factories openSession
// chains to build one session, each from what the earlier ones made.
import * as HostProcess from "@mp-lb/simplkode-shared/HostProcess";
import * as Effect from "effect/Effect";
import * as ProviderHost from "@mp-lb/simplkode-provider-core/server/ProviderHost";
import * as McpProviderSessions from "@mp-lb/simplkode-provider-core/server/McpProviderSessions";
import * as ProviderEventLoggers from "@mp-lb/simplkode-provider-core/server/ProviderEventLoggers";
import * as OpenCodeRuntime from "./OpenCodeRuntime.ts";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { OpenCodeSettings } from "../settings.ts";
import {
  mergeProviderInstanceEnvironment,
} from "@mp-lb/simplkode-provider-core/server/instanceEnvironment";
import {
  turnScopedSelectionTransition,
} from "@mp-lb/simplkode-provider-core/server/selectionTransition";
import type { ProviderDriverCreateInput } from "@mp-lb/simplkode-provider-core/server/driver";
import type { OpenCodeAdapterOptions } from "./adapter/options.ts";
import { OPENCODE_PROVIDER } from "./adapter/constants.ts";
import { OpenCodeProviderCapabilities } from "./adapter/capabilities.ts";
import { makeOpenCodeAdapterContext } from "./adapter/adapterContext.ts";
import { makeOpenCodeSessionConnection } from "./adapter/session/connection.ts";
import { makeOpenCodeSessionState } from "./adapter/session/state.ts";
import { makeOpenCodeSessionEvents } from "./adapter/session/events.ts";
import { makeOpenCodeSessionRequests } from "./adapter/session/requests.ts";
import { makeOpenCodeSessionSubagents } from "./adapter/session/subagents.ts";
import { makeOpenCodeSessionAbort } from "./adapter/session/abort.ts";
import { makeOpenCodeSessionTurnItems } from "./adapter/session/turnItems.ts";
import { makeOpenCodeSessionTurns } from "./adapter/session/turns.ts";
import { makeOpenCodeSessionAdmission } from "./adapter/session/admission.ts";
import { makeOpenCodeSessionMessages } from "./adapter/session/messages.ts";
import { makeOpenCodeSessionWakes } from "./adapter/session/wakes.ts";
import { makeOpenCodeSessionEventRouting } from "./adapter/session/eventRouting.ts";
import { makeOpenCodeSessionStream } from "./adapter/session/stream.ts";
import { makeOpenCodeSessionThreads } from "./adapter/session/threads.ts";
import { makeOpenCodeSessionStartTurn } from "./adapter/session/startTurn.ts";
import { makeOpenCodeSessionRuntime } from "./adapter/session/runtime.ts";
export { OPENCODE_PROVIDER } from "./adapter/constants.ts";
export { openCodePermissionRequestKind } from "./adapter/permissions.ts";

const makeOpenCodeAdapter = Effect.fn("makeOpenCodeAdapter")(function* (
  options: OpenCodeAdapterOptions,
) {
  const adapter = yield* makeOpenCodeAdapterContext(options);
  return ProviderAdapter.ProviderAdapter.of({
    instanceId: options.instanceId,
    driver: OPENCODE_PROVIDER,
    checksVersionAtHandshake: true,
    getCapabilities: Effect.fn("OpencodeAdapter.getCapabilities")(function () {
      return Effect.succeed(OpenCodeProviderCapabilities);
    }),
    planSelectionTransition: Effect.fn("OpencodeAdapter.planSelectionTransition")(function () {
      return Effect.succeed(turnScopedSelectionTransition());
    }),
    openSession: Effect.fn("OpenCodeAdapter.openSession")(
      function* (input: ProviderAdapter.ProviderAdapterOpenSessionInput) {
        const ctx0 = { ...adapter, input };
        const ctx1 = { ...ctx0, ...(yield* makeOpenCodeSessionConnection(ctx0)) };
        const ctx2 = { ...ctx1, ...(yield* makeOpenCodeSessionState(ctx1)) };
        const ctx3 = { ...ctx2, ...(makeOpenCodeSessionEvents(ctx2)) };
        const ctx4 = { ...ctx3, ...(makeOpenCodeSessionRequests(ctx3)) };
        const ctx5 = { ...ctx4, ...(makeOpenCodeSessionSubagents(ctx4)) };
        const ctx6 = { ...ctx5, ...(makeOpenCodeSessionAbort(ctx5)) };
        const ctx7 = { ...ctx6, ...(makeOpenCodeSessionTurnItems(ctx6)) };
        const ctx8 = { ...ctx7, ...(makeOpenCodeSessionTurns(ctx7)) };
        const ctx9 = { ...ctx8, ...(makeOpenCodeSessionAdmission(ctx8)) };
        const ctx10 = { ...ctx9, ...(makeOpenCodeSessionMessages(ctx9)) };
        const ctx11 = { ...ctx10, ...(makeOpenCodeSessionWakes(ctx10)) };
        const ctx12 = { ...ctx11, ...(makeOpenCodeSessionEventRouting(ctx11)) };
        const ctx13 = { ...ctx12, ...(yield* makeOpenCodeSessionStream(ctx12)) };
        const ctx14 = { ...ctx13, ...(makeOpenCodeSessionThreads(ctx13)) };
        const ctx15 = { ...ctx14, ...(makeOpenCodeSessionStartTurn(ctx14)) };
        const ctx16 = { ...ctx15, ...(makeOpenCodeSessionRuntime(ctx15)) };
        return ctx16.runtimeSession;
      },
      (effect, input) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterOpenSessionError({
                driver: OPENCODE_PROVIDER,
                providerSessionId: input.providerSessionId,
                cause,
              }),
          ),
        ),
    ),
  });
});

export type OpenCodeAdapterDriverEnv =
  | OpenCodeRuntime.OpenCodeRuntime
  | IdAllocator.IdAllocator
  | McpProviderSessions.McpProviderSessions
  | ProviderEventLoggers.ProviderEventLoggers
  | ProviderHost.ProviderHost;

export const createOpenCodeAdapter = Effect.fn("OpenCodeAdapterDriver.create")(
  function* (input: ProviderDriverCreateInput<OpenCodeSettings>) {
    const hostEnvironment = yield* HostProcess.Environment;
    const providerEventLoggers = yield* ProviderEventLoggers.ProviderEventLoggers;
    return yield* makeOpenCodeAdapter({
      instanceId: input.instanceId,
      settings: { ...input.config, enabled: input.enabled },
      environment: yield* mergeProviderInstanceEnvironment(input.environment, hostEnvironment),
      ...(providerEventLoggers.native === undefined
        ? {}
        : { nativeEventLogger: providerEventLoggers.native }),
    });
  },
  (effect, input) =>
    effect.pipe(
      Effect.mapError(
        (cause) =>
          new ProviderAdapter.ProviderAdapterDriverCreateError({
            driver: OPENCODE_PROVIDER,
            instanceId: input.instanceId,
            detail: "Failed to create OpenCode v2 adapter.",
            cause,
          }),
      ),
    ),
);

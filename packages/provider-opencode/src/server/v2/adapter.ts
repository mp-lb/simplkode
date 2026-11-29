// Split from T3 Code's packages/provider-opencode/src/server/v2/adapter.ts. make builds the
// adapter here; adapter/ holds its helpers by concern (capabilities, session state types,
// permissions, approvals, turns, models, connection recovery, errors), adapterContext.ts what
// every session shares, and adapter/session/ the factories openSession chains to build one
// session, each from what the earlier ones made.
import * as Effect from "effect/Effect";
import * as Scope from "effect/Scope";
import * as OpenCode2Server from "./OpenCode2Server.ts";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderInstanceId } from "@mp-lb/simplcode-contracts";
import {
  turnScopedSelectionTransition,
} from "@mp-lb/simplcode-provider-core/server/selectionTransition";
import { OpenCode2ProviderCapabilities } from "./adapter/capabilities.ts";
import { makeOpenCode2AdapterContext } from "./adapter/adapterContext.ts";
import { makeOpenCode2SessionState } from "./adapter/session/state.ts";
import { makeOpenCode2SessionThreads } from "./adapter/session/threads.ts";
import { makeOpenCode2SessionGoals } from "./adapter/session/goals.ts";
import { makeOpenCode2SessionModels } from "./adapter/session/models.ts";
import { makeOpenCode2SessionTurnItems } from "./adapter/session/turnItems.ts";
import { makeOpenCode2SessionTools } from "./adapter/session/tools.ts";
import { makeOpenCode2SessionTurns } from "./adapter/session/turns.ts";
import { makeOpenCode2SessionPermissions } from "./adapter/session/permissions.ts";
import { makeOpenCode2SessionSubagents } from "./adapter/session/subagents.ts";
import { makeOpenCode2SessionShells } from "./adapter/session/shells.ts";
import { makeOpenCode2SessionRequests } from "./adapter/session/requests.ts";
import { makeOpenCode2SessionFinishTurn } from "./adapter/session/finishTurn.ts";
import { makeOpenCode2SessionWakes } from "./adapter/session/wakes.ts";
import { makeOpenCode2SessionApprovals } from "./adapter/session/approvals.ts";
import { makeOpenCode2SessionSettling } from "./adapter/session/settling.ts";
import { makeOpenCode2SessionEvents } from "./adapter/session/events.ts";
import { makeOpenCode2SessionHistory } from "./adapter/session/history.ts";
import { makeOpenCode2SessionPrompts } from "./adapter/session/prompts.ts";
import { makeOpenCode2SessionStartTurn } from "./adapter/session/startTurn.ts";
import { makeOpenCode2SessionBackground } from "./adapter/session/background.ts";
import { makeOpenCode2SessionConnection } from "./adapter/session/connection.ts";
import { makeOpenCode2SessionRuntime } from "./adapter/session/runtime.ts";

export const make = Effect.fn("OpenCode2Adapter.make")(function* (instanceId: ProviderInstanceId) {
  const adapter = yield* makeOpenCode2AdapterContext(instanceId);
  const { borrow, driver, nativeGoalSupportCell } = adapter;
  const openSession = Effect.fn("OpenCode2Adapter.openSession")(function* (
    input: Parameters<ProviderAdapter.ProviderAdapter["Service"]["openSession"]>[0],
    initial: {
      readonly connection: OpenCode2Server.OpenCode2Connection;
      readonly scope: Scope.Closeable;
    },
  ) {
    const ctx0 = { ...adapter, input, initial };
    const ctx1 = { ...ctx0, ...(yield* makeOpenCode2SessionState(ctx0)) };
    const ctx2 = { ...ctx1, ...(makeOpenCode2SessionThreads(ctx1)) };
    const ctx3 = { ...ctx2, ...(makeOpenCode2SessionGoals(ctx2)) };
    const ctx4 = { ...ctx3, ...(makeOpenCode2SessionModels(ctx3)) };
    const ctx5 = { ...ctx4, ...(makeOpenCode2SessionTurnItems(ctx4)) };
    const ctx6 = { ...ctx5, ...(makeOpenCode2SessionTools(ctx5)) };
    const ctx7 = { ...ctx6, ...(makeOpenCode2SessionTurns(ctx6)) };
    const ctx8 = { ...ctx7, ...(makeOpenCode2SessionPermissions(ctx7)) };
    const ctx9 = { ...ctx8, ...(makeOpenCode2SessionSubagents(ctx8)) };
    const ctx10 = { ...ctx9, ...(makeOpenCode2SessionShells(ctx9)) };
    const ctx11 = { ...ctx10, ...(makeOpenCode2SessionRequests(ctx10)) };
    const ctx12 = { ...ctx11, ...(makeOpenCode2SessionFinishTurn(ctx11)) };
    const ctx13 = { ...ctx12, ...(makeOpenCode2SessionWakes(ctx12)) };
    const ctx14 = { ...ctx13, ...(makeOpenCode2SessionApprovals(ctx13)) };
    const ctx15 = { ...ctx14, ...(makeOpenCode2SessionSettling(ctx14)) };
    const ctx16 = { ...ctx15, ...(makeOpenCode2SessionEvents(ctx15)) };
    const ctx17 = { ...ctx16, ...(makeOpenCode2SessionHistory(ctx16)) };
    const ctx18 = { ...ctx17, ...(makeOpenCode2SessionPrompts(ctx17)) };
    const ctx19 = { ...ctx18, ...(makeOpenCode2SessionStartTurn(ctx18)) };
    const ctx20 = { ...ctx19, ...(makeOpenCode2SessionBackground(ctx19)) };
    const ctx21 = { ...ctx20, ...(yield* makeOpenCode2SessionConnection(ctx20)) };
    const ctx22 = { ...ctx21, ...(yield* makeOpenCode2SessionRuntime(ctx21)) };
    return ctx22.runtime;
  });

  return ProviderAdapter.ProviderAdapter.of({
    instanceId,
    driver,
    getCapabilities: Effect.fn("OpencodeAdapter.getCapabilities")(function () {
      return Effect.succeed({
        ...OpenCode2ProviderCapabilities,
        turns: {
          ...OpenCode2ProviderCapabilities.turns,
          ...(nativeGoalSupportCell.value === undefined ? {} : { supportsNativeGoals: nativeGoalSupportCell.value }),
        },
      });
    }),
    planSelectionTransition: Effect.fn("OpencodeAdapter.planSelectionTransition")(function () {
      return Effect.succeed(turnScopedSelectionTransition());
    }),
    // The session borrows the instance's server for as long as it is open, so a
    // spawned server is not idle-stopped under a long tool call.
    openSession: Effect.fn("OpenCode2Adapter.borrowAndOpenSession")(
      function* (input) {
        const scope = yield* Scope.make();
        yield* Effect.addFinalizer((exit) => Scope.close(scope, exit));
        const connection = yield* borrow.pipe(Effect.provideService(Scope.Scope, scope));
        return yield* openSession(input, { connection, scope });
      },
      (effect, input) =>
        effect.pipe(
          Effect.mapError(
            (cause) =>
              new ProviderAdapter.ProviderAdapterOpenSessionError({
                driver,
                providerSessionId: input.providerSessionId,
                cause,
              }),
          ),
        ),
    ),
  });
});

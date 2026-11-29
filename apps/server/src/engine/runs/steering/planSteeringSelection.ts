import * as Effect from "effect/Effect";
import {
  OrchestratorDispatchError,
  OrchestratorProviderAdapterError,
} from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { SteerIntoRunInput, SteerTarget } from "./steerIntoRunTypes.ts";

/** Asking the run's adapter how a steer's new model selection applies, and refusing what it rejects. */
export const makePlanSteeringSelection = (ctx: OrchestratorContext) => {
  const { providerAdapters } = ctx;
  const planSteeringSelection = Effect.fnUntraced(function* (
    input: SteerIntoRunInput,
    { targetRun, session }: Pick<SteerTarget, "targetRun" | "session">,
    selectionChanged: boolean,
    providerInstanceChanged: boolean,
  ) {
    const selectionTransition =
      selectionChanged && !providerInstanceChanged
        ? yield* providerAdapters.get(targetRun.providerInstanceId).pipe(
            Effect.flatMap((adapter) =>
              adapter.planSelectionTransition({
                current: targetRun.modelSelection,
                target: input.modelSelection,
                sessionCapabilities: session.providerSession.capabilities,
              }),
            ),
            Effect.mapError(
              (cause) =>
                new OrchestratorProviderAdapterError({
                  commandId: input.command.commandId,
                  providerInstanceId: targetRun.providerInstanceId,
                  cause,
                }),
            ),
          )
        : null;
    if (selectionTransition?.type === "reject") {
      return yield* new OrchestratorDispatchError({
        commandId: input.command.commandId,
        commandType: input.command.type,
        cause: selectionTransition.reason,
      });
    }
    return selectionTransition;
  });
  return { planSteeringSelection };
};

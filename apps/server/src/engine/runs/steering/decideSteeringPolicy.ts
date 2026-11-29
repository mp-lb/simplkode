import * as Effect from "effect/Effect";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { SteerState } from "./steerIntoRunTypes.ts";

/** Deciding whether a steer joins the running turn or restarts it. */
export const makeDecideSteeringPolicy = (ctx: OrchestratorContext) => {
  const { commandPolicy, mapDispatchError } = ctx;
  const decideSteeringPolicy = Effect.fnUntraced(function* ({
    input,
    targetRun,
    session,
    selectionChanged,
    providerInstanceChanged,
    selectionTransition,
  }: SteerState) {
    // A selection the provider applies on its next turn joins the running
    // turn as a steer and waits for the next turn. Restarting the turn for it
    // would end the turn's native subagents, which a steer must never do.
    const selectionMustApplyNow =
      selectionChanged &&
      (providerInstanceChanged || selectionTransition?.type !== "apply_on_next_turn");
    const attachmentsNeedRestart =
      input.attachments.length > 0 &&
      session.providerSession.capabilities.turns.activeSteeringAcceptsAttachments === false;
    return yield* mapDispatchError(input.command)(
      commandPolicy.decideSteeringExecution({
        commandId: input.command.commandId,
        threadId: input.command.threadId,
        providerInstanceId: targetRun.providerInstanceId,
        capabilities: session.providerSession.capabilities,
        forceRestart: input.forceRestart || selectionMustApplyNow || attachmentsNeedRestart,
      }),
    );
  });
  return { decideSteeringPolicy };
};

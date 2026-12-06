import * as Effect from "effect/Effect";
import type { TurnStartContext } from "../turnStartContext.ts";
import { conversationBefore } from "./conversationBefore.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * The thread's conversation before this run, for a session that keeps no history of its own
 * (`wantsConversationHistory`, such as a quick chat's model API); undefined for every other.
 * It comes from the engine's records, so it survives restarts.
 */
export const makeLoadConversation = (ctx: TurnStartContext) => {
  const { projectionStore } = ctx;
  return Effect.fn("ProviderTurnStartService.loadConversation")(function* (turnStart: TurnStart) {
    if (turnStart.session.wantsConversationHistory !== true) return undefined;
    const history = yield* projectionStore.getTurnStartHistory(turnStart.input.threadId);
    return conversationBefore(turnStart.projection.runs, turnStart.run, history);
  });
};

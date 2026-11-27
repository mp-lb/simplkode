import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import type { Session } from "../schemas/sessionSchema";
import type { SessionItem } from "../schemas/sessionItemSchema";
import type { AppliedEvent } from "./AppliedEvent";
import type { ReducerContext } from "./ReducerContext";
import { settleItems } from "./settleItems";

/** Closes out a turn: settles open items, then goes idle or records the error. */
export const endTurn = (
  previous: Session,
  touched: Session,
  event: Extract<AgentEvent, { type: "turn_completed" | "turn_failed" }>,
  context: ReducerContext,
): AppliedEvent => {
  const settled = settleItems(previous.items);
  const changedItems = settled.filter((item, i) => item !== previous.items[i]);

  if (event.type === "turn_completed")
    return {
      session: { ...touched, status: "idle", items: settled },
      changedItems,
    };

  const error: SessionItem = {
    kind: "error",
    id: context.newId(),
    message: event.message,
  };

  return {
    session: { ...touched, status: "error", items: [...settled, error] },
    changedItems: [...changedItems, error],
  };
};

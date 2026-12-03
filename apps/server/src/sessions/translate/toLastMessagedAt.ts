import {
  idleCompactionOf,
  type ConversationMessage,
} from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";

/**
 * When the user last sent a message, from a thread's messages, as the thread
 * list reports it: the user's own, not wakes or agents' messages in the
 * user's role, nor idle compactions. Null if they never have.
 */
export const toLastMessagedAt = (
  messages: ReadonlyArray<ConversationMessage>,
): string | null => {
  const latest = messages
    .filter(
      (message) =>
        message.role === "user" &&
        message.createdBy === "user" &&
        idleCompactionOf(message) === undefined,
    )
    .reduce<
      ConversationMessage | undefined
    >((newest, message) => (!newest || DateTime.toEpochMillis(message.updatedAt) > DateTime.toEpochMillis(newest.updatedAt) ? message : newest), undefined);

  return latest ? DateTime.formatIso(latest.updatedAt) : null;
};

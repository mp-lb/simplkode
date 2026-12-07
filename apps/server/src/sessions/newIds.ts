import { CommandId, MessageId, ThreadId } from "@mp-lb/simplkode-contracts";
import { randomUUID } from "node:crypto";

/** Fresh ids for the engine's commands, messages and threads. */
export const newIds = {
  command: () => CommandId.make(randomUUID()),
  message: () => MessageId.make(randomUUID()),
  thread: () => ThreadId.make(randomUUID()),
};

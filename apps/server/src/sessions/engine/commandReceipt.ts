import type { CommandId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { CommandReceiptStore } from "../../engine/storage/CommandReceiptStore.ts";

/** The engine's receipt for a command, if it has carried it out. */
export const commandReceipt = (commandId: CommandId) =>
  Effect.gen(function* () {
    const receipts = yield* CommandReceiptStore;
    return yield* receipts.getByCommandId(commandId);
  });

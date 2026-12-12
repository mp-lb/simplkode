import { CommandId } from "@mp-lb/simplkode-contracts";
import { newIds } from "./newIds.ts";

/**
 * The engine's id for a command a client sent: the client's own id, so the
 * engine's receipts make a repeat replay instead of running again, or a
 * fresh one when the client gave none. A client command that becomes
 * several engine commands names each with its `part`.
 */
export const commandIdFor = (clientId: string | undefined, part?: string) =>
  clientId === undefined
    ? newIds.command()
    : CommandId.make(part === undefined ? clientId : `${clientId}:${part}`);

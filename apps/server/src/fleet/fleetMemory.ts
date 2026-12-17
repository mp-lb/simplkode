import type { ServerSecretStore } from "../auth/ServerSecretStore.ts";
import { secretJson } from "./secretJson.ts";

/** A device as this computer first saw it. */
export interface SeenDevice {
  readonly id: string;
  readonly name: string;
  readonly key: string;
  readonly serves: boolean;
  readonly firstSeen: number;
  /** Whether the person has seen the notice that it joined. */
  readonly acknowledged: boolean;
}

/** A removed device: refused from now on, under that id and key. */
export interface RemovedDevice {
  readonly id: string;
  readonly key: string;
}

/**
 * What this computer remembers of the fleet: every device it has seen (to
 * announce new ones), and the removed ones, which it keeps and passes to
 * the other computers so a removal sticks (a relay restart can't undo it).
 */
export interface FleetMemory {
  readonly cloud?: { readonly account: string; readonly syncedAt: number };
  readonly seen: ReadonlyArray<SeenDevice>;
  readonly removed: ReadonlyArray<RemovedDevice>;
  /** Whether it has had its first device list (whose devices aren't news). */
  readonly baselined: boolean;
}

const isMemory = (value: unknown): value is FleetMemory => {
  const memory = value as Partial<FleetMemory> | null;
  return (
    Array.isArray(memory?.seen) &&
    Array.isArray(memory.removed) &&
    typeof memory.baselined === "boolean"
  );
};

/** The fleet memory (`fleet-memory` in the secrets folder). */
export const fleetMemory = (secrets: ServerSecretStore["Service"]) =>
  secretJson(secrets, "fleet-memory", isMemory);

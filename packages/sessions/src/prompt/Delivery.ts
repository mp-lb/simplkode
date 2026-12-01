import * as Schema from "effect/Schema";

/**
 * How a follow-up reaches a working agent:
 * - `steer`: into the current turn (the default);
 * - `queue`: as the next turn, once the current one ends. It waits in the
 *   transcript's `queue` until then.
 * An idle agent starts a turn with it either way.
 */
export const Delivery = Schema.Literals(["steer", "queue"]);
export type Delivery = typeof Delivery.Type;

/**
 * The oldest `API_VERSION` this side still speaks: a client talks to a
 * server when their ranges (`MIN_API_VERSION` to `API_VERSION`) overlap.
 * Raise it once no supported client or server needs the older shapes,
 * after a change that keeps them served alongside the new ones for a while.
 */
export const MIN_API_VERSION = 1;

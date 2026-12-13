import { retryLostCalls } from "@mp-lb/simplkode-sessions";
import type * as Effect from "effect/Effect";

type AnyCall = (...args: never) => Effect.Effect<unknown, unknown, unknown>;

/** The calls that set something to a value, so trying one again is safe. */
const SETTERS = [
  "snooze",
  "setSnoozeNote",
  "archive",
  "pin",
  "movePin",
  "setNotes",
  "markRead",
  "setTags",
  "setRepos",
  "saveDraft",
  "deleteDraft",
  "markDraftLaunched",
  "setPinnedTags",
  "releaseLock",
  "reorderLockQueue",
  "deleteLock",
  "saveSettings",
  "acknowledgeNewDevices",
  "forgetDevices",
  "mergeSyncedSettings",
] as const;

/**
 * The client with every call that sets something to a value tried again
 * while it's lost on the way (the connection dropped as it went out, or
 * the computer isn't there yet), as the sessions client does with its
 * commands (`retryLostCalls`). Repeating one changes nothing, so the
 * outcome is the same as one try's.
 */
export const withRetries = <
  C extends Record<(typeof SETTERS)[number], AnyCall>,
>(
  client: C,
): C => {
  const retried: Partial<Record<(typeof SETTERS)[number], AnyCall>> = {};

  for (const name of SETTERS) {
    const call = client[name] as (
      ...args: ReadonlyArray<unknown>
    ) => Effect.Effect<unknown, unknown, unknown>;

    retried[name] = ((...args: ReadonlyArray<unknown>) =>
      retryLostCalls(call(...args))) as AnyCall;
  }

  return { ...client, ...retried };
};

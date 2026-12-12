import * as Effect from "effect/Effect";
import { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schedule from "effect/Schedule";

/** How long a command keeps trying while the computer can't be reached. */
export const COMMAND_RETRY_MS = 2 * 60_000;

const lostOnTheWay = (error: unknown) => error instanceof RpcClientError;

/**
 * Tries a command again, with the same id, while it's lost on the way (the
 * connection dropped or isn't there), backing off up to five seconds, for
 * up to `COMMAND_RETRY_MS`. Safe only for commands with a client-made id,
 * which the computer carries out once. Its own answers, such as a refusal,
 * aren't retried.
 */
export const retryLostCalls = <A, E, R>(call: Effect.Effect<A, E, R>) =>
  call.pipe(
    Effect.retry({
      while: lostOnTheWay,
      schedule: Schedule.min([
        Schedule.exponential("250 millis"),
        Schedule.spaced("5 seconds"),
      ]).pipe(Schedule.upTo({ duration: `${COMMAND_RETRY_MS} millis` })),
    }),
  );

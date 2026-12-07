import { SessionError, type SessionId } from "@mp-lb/simplkode-sessions";
import { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";

/** Fails for a harness's own subagent, which only its provider drives. */
export const refuseNativeSubagent = (
  deps: SessionsDeps,
  id: SessionId,
  action: string,
) =>
  deps.engine.nativeSubagent(ThreadId.make(id)).pipe(
    Effect.mapError(rejected),
    Effect.flatMap((native) =>
      native === null
        ? Effect.void
        : Effect.fail(
            new SessionError({
              reason: "rejected",
              message: `Session ${id} is a subagent its provider runs, so it can't ${action}. Message its parent session ${native.parentThreadId} instead.`,
            }),
          ),
    ),
  );

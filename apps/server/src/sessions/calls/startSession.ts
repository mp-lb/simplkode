import type { SessionId } from "@mp-lb/simplkode-sessions";
import { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import { newIds } from "../newIds.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { launchSession, type StartInput } from "./launchSession.ts";

// Starts with a client's id take turns (see startSession).
const startsWithIds = Semaphore.makeUnsafe(1);

/**
 * Starts a session in its own chat folder (see chats/createChatFolder.ts),
 * with any instructions written where its agent reads them. Its `folders`
 * are recorded there too, and become its agent's extra working folders on
 * every turn (see engine/providerSessions/RuntimePolicy.ts).
 *
 * With a client-made `id`, a start that already happened returns that
 * session instead of making another: starts with ids take turns, so two
 * tries at once can't both get past that check.
 */
export const startSession = (deps: SessionsDeps, input: StartInput) =>
  input.id === undefined
    ? launchSession(deps, input, newIds.thread())
    : startsWithIds.withPermits(1)(
        Effect.gen(function* () {
          const id: SessionId = input.id as SessionId;
          const existing = yield* deps.engine
            .sessionThreads(ThreadId.make(id))
            .pipe(Effect.mapError(rejected));
          if (existing.length > 0) return id;
          return yield* launchSession(deps, input, ThreadId.make(id));
        }),
      );

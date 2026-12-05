import {
  SessionError,
  type FeedEvent,
  type FeedState,
  type SessionId,
} from "@mp-lb/simplcode-sessions";
import { ThreadId } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { diffFeed } from "../translate/diffFeed.ts";
import { toFeedState } from "../translate/toFeedState.ts";
import { attachmentUrlCache } from "./attachmentUrlCache.ts";
import { batchWithin } from "./batchWithin.ts";

/**
 * What the T3-like feed is built from: a snapshot, then what changed. Like
 * `watchSession`, each burst of engine events re-reads the thread, over the
 * most recent history window widened by `earlierPages` older pages.
 */
export const watchFeed = (
  deps: SessionsDeps,
  input: { readonly id: SessionId; readonly earlierPages?: number | undefined },
): Stream.Stream<FeedEvent, SessionError> =>
  Stream.suspend(() => {
    const threadId = ThreadId.make(input.id);
    const urls = attachmentUrlCache(deps);
    let previous: FeedState | null = null;
    let sequence = 0;

    const read = deps.engine.readThread(threadId, input.earlierPages).pipe(
      Effect.mapError(
        () =>
          new SessionError({
            reason: "not_found",
            message: `No session ${input.id}.`,
          }),
      ),
      Effect.tap((thread) => urls.mint(thread.projection)),
      Effect.map(({ projection, hasMoreHistory, sequence: readThrough }) => {
        sequence = readThrough;
        const next = toFeedState(projection, hasMoreHistory, urls.all());
        const events = diffFeed(previous, next);
        previous = next;
        return events;
      }),
    );

    // The first read fails fast for an unknown session; later reads follow the engine.
    return Stream.fromEffect(read).pipe(
      Stream.concat(
        Stream.suspend(() =>
          deps.engine.threadChanges(threadId, sequence),
        ).pipe(
          Stream.orDie,
          batchWithin,
          Stream.mapEffect(() => read),
        ),
      ),
      Stream.flatMap((events) => Stream.fromIterable(events)),
    );
  });

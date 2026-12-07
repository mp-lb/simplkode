import {
  SessionError,
  type SessionId,
  type Transcript,
  type TranscriptEvent,
} from "@mp-lb/simplkode-sessions";
import { ThreadId, type ChatAttachment } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { nativeSubagentParent } from "../engine/nativeSubagentParent.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { diffTranscript } from "../translate/diffTranscript.ts";
import { toTranscript } from "../translate/toTranscript.ts";
import { attachmentUrlCache } from "./attachmentUrlCache.ts";
import { batchWithin } from "./batchWithin.ts";
import { readSubagentStatus } from "./readSubagentStatus.ts";
import { sessionChanges } from "./sessionChanges.ts";

/**
 * A session's transcript: a snapshot, then what changed. Each burst of engine
 * events re-reads the thread and sends the difference, so the transcript is
 * always exactly the translation of the engine's current state. A harness's
 * own subagent also follows its parent's record of the task, for its status.
 */
export const watchSession = (
  deps: SessionsDeps,
  input: { readonly id: SessionId },
): Stream.Stream<TranscriptEvent, SessionError> =>
  Stream.suspend(() => {
    const threadId = ThreadId.make(input.id);
    const urls = attachmentUrlCache(deps);
    let previous: Transcript | null = null;
    let sequence = 0;
    let parentThreadId: ThreadId | null = null;

    const read = deps.engine.readThread(threadId).pipe(
      Effect.mapError(
        () =>
          new SessionError({
            reason: "not_found",
            message: `No session ${input.id}.`,
          }),
      ),
      Effect.tap((thread) => urls.mint(thread.projection)),
      // Read the task after the thread, so changes after `sequence` cover it.
      Effect.flatMap((thread) => {
        parentThreadId = nativeSubagentParent(thread.projection.thread);
        return readSubagentStatus(deps, parentThreadId, threadId).pipe(
          Effect.map((subagentStatus) => ({ ...thread, subagentStatus })),
        );
      }),
      Effect.map(({ projection, sequence: readThrough, subagentStatus }) => {
        sequence = readThrough;
        const next = toTranscript(
          projection,
          (attachment: ChatAttachment) => urls.url(attachment.id),
          subagentStatus,
        );
        const events = diffTranscript(previous, next);
        previous = next;
        return events;
      }),
    );

    // The first read fails fast for an unknown session; later reads follow the engine.
    return Stream.fromEffect(read).pipe(
      Stream.concat(
        Stream.suspend(() =>
          sessionChanges(deps, threadId, parentThreadId, sequence),
        ).pipe(
          Stream.orDie,
          batchWithin,
          Stream.mapEffect(() => read),
        ),
      ),
      Stream.flatMap((events) => Stream.fromIterable(events)),
    );
  });

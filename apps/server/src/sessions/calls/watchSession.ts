import {
  SessionError,
  type SessionId,
  type Transcript,
  type TranscriptEvent,
} from "@mp-lb/simplcode-sessions";
import {
  ORCHESTRATION_V2_WS_METHODS,
  ThreadId,
  WS_METHODS,
  type ChatAttachment,
  type OrchestrationV2ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { diffTranscript } from "../translate/diffTranscript.ts";
import { toTranscript } from "../translate/toTranscript.ts";
import { batchWithin } from "./batchWithin.ts";

// Asset URLs expire after an hour; mint a new one when less than this is left.
const URL_REFRESH_MARGIN_MS = 5 * 60_000;

const attachmentsIn = (projection: OrchestrationV2ThreadProjection) =>
  projection.visibleTurnItems.flatMap((row) =>
    row.item.type === "user_message" ? row.item.attachments : [],
  );

/**
 * A session's transcript: a snapshot, then what changed. Each burst of engine
 * events re-reads the thread and sends the difference, so the transcript is
 * always exactly the translation of the engine's current state.
 */
export const watchSession = (
  deps: SessionsDeps,
  input: { readonly id: SessionId },
): Stream.Stream<TranscriptEvent, SessionError> =>
  Stream.suspend(() => {
    const threadId = ThreadId.make(input.id);
    const urls = new Map<
      string,
      { readonly url: string; readonly expiresAt: number }
    >();
    let previous: Transcript | null = null;

    const mintUrls = (projection: OrchestrationV2ThreadProjection) =>
      Effect.forEach(
        attachmentsIn(projection).filter((attachment) => {
          const cached = urls.get(attachment.id);
          return (
            cached === undefined ||
            cached.expiresAt - Date.now() < URL_REFRESH_MARGIN_MS
          );
        }),
        (attachment) =>
          deps
            .engine(WS_METHODS.assetsCreateUrl, {
              resource: { _tag: "attachment", attachmentId: attachment.id },
            })
            .pipe(
              Effect.tap((result) =>
                Effect.sync(() =>
                  urls.set(attachment.id, {
                    url: result.relativeUrl,
                    expiresAt: result.expiresAt,
                  }),
                ),
              ),
              Effect.catchCause((cause) =>
                Effect.logWarning("Attachment URL unavailable", cause),
              ),
            ),
        { discard: true },
      );

    const read = deps
      .engine(ORCHESTRATION_V2_WS_METHODS.getThreadProjection, { threadId })
      .pipe(
        Effect.mapError(
          () =>
            new SessionError({
              reason: "not_found",
              message: `No session ${input.id}.`,
            }),
        ),
        Effect.tap(mintUrls),
        Effect.map((projection) => {
          const next = toTranscript(
            projection,
            (attachment: ChatAttachment) => urls.get(attachment.id)?.url ?? "",
          );
          const events = diffTranscript(previous, next);
          previous = next;
          return events;
        }),
      );

    // The first read fails fast for an unknown session; later reads follow the engine.
    return Stream.fromEffect(read).pipe(
      Stream.concat(
        deps
          .engine(ORCHESTRATION_V2_WS_METHODS.subscribeThread, { threadId })
          .pipe(
            Stream.orDie,
            batchWithin,
            Stream.mapEffect(() => read),
          ),
      ),
      Stream.flatMap((events) => Stream.fromIterable(events)),
    );
  });

import type { ThreadProjection } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";

// Asset URLs expire after an hour; mint a new one when less than this is left.
const URL_REFRESH_MARGIN_MS = 5 * 60_000;

const attachmentsIn = (projection: ThreadProjection) =>
  projection.visibleTurnItems.flatMap((row) =>
    row.item.type === "user_message" ? row.item.attachments : [],
  );

/**
 * Fetchable URLs for a watched thread's attachments, minted as they appear
 * and again before they expire.
 */
export const attachmentUrlCache = (deps: SessionsDeps) => {
  const urls = new Map<
    string,
    { readonly url: string; readonly expiresAt: number }
  >();

  const mint = (projection: ThreadProjection) =>
    Effect.forEach(
      attachmentsIn(projection).filter((attachment) => {
        const cached = urls.get(attachment.id);
        return (
          cached === undefined ||
          cached.expiresAt - Date.now() < URL_REFRESH_MARGIN_MS
        );
      }),
      (attachment) =>
        deps.engine.attachmentUrl(attachment.id).pipe(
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

  return {
    mint,
    url: (id: string) => urls.get(id)?.url ?? "",
    all: (): Record<string, string> =>
      Object.fromEntries([...urls].map(([id, { url }]) => [id, url])),
  };
};

import { PinnedTags } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { tidyPinnedTags } from "./tidyPinnedTags.ts";

const TagsJson = Schema.fromJsonString(PinnedTags);

/**
 * The tags pinned to the front of the tag filter, in order, stored as one
 * row of `app_pinned_tags` and kept in memory so `pinnedTags` can follow
 * them. Unreadable or missing ones count as none.
 */
export const makePinnedTags = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<{ readonly tagsJson: string }>`
    SELECT tags_json AS "tagsJson" FROM app_pinned_tags WHERE id = 1
  `;
  const stored =
    rows[0] === undefined
      ? Option.none()
      : Schema.decodeUnknownOption(TagsJson)(rows[0].tagsJson);
  const current = yield* SubscriptionRef.make<PinnedTags>(
    Option.getOrElse(stored, () => []),
  );

  const set = (tags: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      const tidy = tidyPinnedTags(tags);
      yield* sql`
        INSERT INTO app_pinned_tags (id, tags_json)
        VALUES (1, ${Schema.encodeSync(TagsJson)(tidy)})
        ON CONFLICT (id) DO UPDATE SET tags_json = excluded.tags_json
      `;
      yield* SubscriptionRef.set(current, tidy);
    }).pipe(Effect.orDie);

  return {
    changes: SubscriptionRef.changes(current),
    get: SubscriptionRef.get(current),
    set,
    /** Renames a pinned tag in place; renaming to another pinned tag merges the two. */
    rename: (from: string, to: string) =>
      Effect.gen(function* () {
        const tags = yield* SubscriptionRef.get(current);
        if (from === to || !tags.includes(from)) return;
        yield* set(tags.map((tag) => (tag === from ? to : tag)));
      }),
    /** Unpins a tag, if it's pinned. */
    remove: (removed: string) =>
      Effect.gen(function* () {
        const tags = yield* SubscriptionRef.get(current);
        if (!tags.includes(removed)) return;
        yield* set(tags.filter((tag) => tag !== removed));
      }),
  };
});

export type PinnedTagsStore = Effect.Success<typeof makePinnedTags>;

import {
  Draft,
  DraftAttachment,
  type DraftContent,
} from "@mp-lb/simplcode-app";
import { ModelChoice } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

type Row = {
  readonly id: string;
  readonly sessionId: string | null;
  readonly title: string | null;
  readonly text: string;
  readonly attachmentsJson: string;
  readonly modelJson: string | null;
  readonly access: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

const Attachments = Schema.fromJsonString(Schema.Array(DraftAttachment));
const Model = Schema.fromJsonString(ModelChoice);
const decodeDraft = Schema.decodeUnknownSync(Draft);

const isEmpty = (content: DraftContent) =>
  content.text.trim() === "" &&
  content.attachments.length === 0 &&
  content.model === null &&
  content.access === null;

/**
 * The app's drafts, stored in `app_drafts` and kept in memory so `drafts`
 * can follow them. Saving an empty draft deletes it.
 */
export const makeDrafts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, session_id AS "sessionId", title, text,
      attachments_json AS "attachmentsJson", model_json AS "modelJson", access,
      created_at AS "createdAt", updated_at AS "updatedAt"
    FROM app_drafts
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<Draft>>(
    rows.flatMap((row) => {
      try {
        return [
          decodeDraft({
            id: row.id,
            sessionId: row.sessionId,
            title: row.title,
            text: row.text,
            attachments: Schema.decodeUnknownSync(Attachments)(
              row.attachmentsJson,
            ),
            model:
              row.modelJson === null
                ? null
                : Schema.decodeUnknownSync(Model)(row.modelJson),
            access: row.access,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          }),
        ];
      } catch {
        return [];
      }
    }),
  );

  const remove = (id: string) =>
    Effect.gen(function* () {
      yield* sql`DELETE FROM app_drafts WHERE id = ${id}`;
      yield* SubscriptionRef.update(all, (drafts) =>
        drafts.filter((draft) => draft.id !== id),
      );
    }).pipe(Effect.orDie);

  const save = (id: string, content: DraftContent) =>
    Effect.gen(function* () {
      if (isEmpty(content)) return yield* remove(id);
      const now = new Date().toISOString();
      const current = (yield* SubscriptionRef.get(all)).find(
        (draft) => draft.id === id,
      );
      const draft: Draft = {
        id,
        ...content,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
      };
      yield* sql`
        INSERT INTO app_drafts (
          id, session_id, title, text, attachments_json, model_json, access,
          created_at, updated_at
        ) VALUES (
          ${id},
          ${draft.sessionId},
          ${draft.title},
          ${draft.text},
          ${Schema.encodeSync(Attachments)(draft.attachments)},
          ${draft.model === null ? null : Schema.encodeSync(Model)(draft.model)},
          ${draft.access},
          ${draft.createdAt},
          ${draft.updatedAt}
        )
        ON CONFLICT (id) DO UPDATE SET
          session_id = excluded.session_id,
          title = excluded.title,
          text = excluded.text,
          attachments_json = excluded.attachments_json,
          model_json = excluded.model_json,
          access = excluded.access,
          updated_at = excluded.updated_at
      `;
      yield* SubscriptionRef.update(all, (drafts) => [
        ...drafts.filter((other) => other.id !== id),
        draft,
      ]);
    }).pipe(Effect.orDie);

  return { changes: SubscriptionRef.changes(all), save, remove };
});

export type DraftsStore = Effect.Success<typeof makeDrafts>;

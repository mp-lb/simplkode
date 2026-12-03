import {
  Draft,
  DraftAttachment,
  DraftField,
  RepoId,
  Tag,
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
  readonly tagsJson: string;
  readonly notes: string;
  readonly pinned: number;
  readonly repoIdsJson: string;
  readonly worktrees: number;
  readonly userSetJson: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

const Attachments = Schema.fromJsonString(Schema.Array(DraftAttachment));
const Model = Schema.fromJsonString(ModelChoice);
const Tags = Schema.fromJsonString(Schema.Array(Tag));
const RepoIds = Schema.fromJsonString(Schema.Array(RepoId));
const UserSet = Schema.fromJsonString(Schema.Array(DraftField));
const decodeDraft = Schema.decodeUnknownSync(Draft);

const isEmpty = (content: DraftContent) =>
  content.text.trim() === "" &&
  content.title === null &&
  content.attachments.length === 0 &&
  content.model === null &&
  content.access === null &&
  content.tags.length === 0 &&
  content.notes.trim() === "" &&
  !content.pinned &&
  content.repoIds.length === 0;

/**
 * The app's drafts, stored in `app_drafts` and kept in memory so `drafts`
 * can follow them. Saving an empty draft deletes it.
 */
export const makeDrafts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, session_id AS "sessionId", title, text,
      attachments_json AS "attachmentsJson", model_json AS "modelJson", access,
      tags_json AS "tagsJson", notes, pinned,
      repo_ids_json AS "repoIdsJson", worktrees, user_set_json AS "userSetJson",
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
            tags: Schema.decodeUnknownSync(Tags)(row.tagsJson),
            notes: row.notes,
            pinned: row.pinned === 1,
            repoIds: Schema.decodeUnknownSync(RepoIds)(row.repoIdsJson),
            worktrees: row.worktrees === 1,
            userSet: Schema.decodeUnknownSync(UserSet)(row.userSetJson),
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
          tags_json, notes, pinned, repo_ids_json, worktrees, user_set_json,
          created_at, updated_at
        ) VALUES (
          ${id},
          ${draft.sessionId},
          ${draft.title},
          ${draft.text},
          ${Schema.encodeSync(Attachments)(draft.attachments)},
          ${draft.model === null ? null : Schema.encodeSync(Model)(draft.model)},
          ${draft.access},
          ${Schema.encodeSync(Tags)(draft.tags)},
          ${draft.notes},
          ${draft.pinned ? 1 : 0},
          ${Schema.encodeSync(RepoIds)(draft.repoIds)},
          ${draft.worktrees ? 1 : 0},
          ${Schema.encodeSync(UserSet)(draft.userSet)},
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
          tags_json = excluded.tags_json,
          notes = excluded.notes,
          pinned = excluded.pinned,
          repo_ids_json = excluded.repo_ids_json,
          worktrees = excluded.worktrees,
          user_set_json = excluded.user_set_json,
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

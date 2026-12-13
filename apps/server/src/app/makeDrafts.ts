import {
  Draft,
  DraftAttachment,
  DraftField,
  DraftSchedule,
  limitNotes,
  RepoId,
  SessionRepo,
  Tag,
  type DraftContent,
} from "@mp-lb/simplkode-app";
import { ModelChoice, type SessionId } from "@mp-lb/simplkode-sessions";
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
  readonly scheduleJson: string | null;
  readonly lastLaunchedAt: string | null;
  readonly madeWorktreesJson: string;
  readonly createdBy: string | null;
  readonly agentSavedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

const Attachments = Schema.fromJsonString(Schema.Array(DraftAttachment));
const Model = Schema.fromJsonString(ModelChoice);
const Tags = Schema.fromJsonString(Schema.Array(Tag));
const RepoIds = Schema.fromJsonString(Schema.Array(RepoId));
const UserSet = Schema.fromJsonString(Schema.Array(DraftField));
const ScheduleJson = Schema.fromJsonString(DraftSchedule);
const MadeWorktrees = Schema.fromJsonString(Schema.Array(SessionRepo));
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
  content.repoIds.length === 0 &&
  content.schedule === null;

/**
 * The app's drafts, stored in `app_drafts` and kept in memory so `drafts`
 * can follow them. Saving an empty draft deletes it; a scheduled one, or
 * one holding worktrees, is never empty. Scheduling a draft counts as
 * launching it, so it first comes due at its schedule's next time; a reply
 * draft can't be scheduled. Saving leaves the worktrees a draft holds
 * alone: only its launches change them.
 */
export const makeDrafts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, session_id AS "sessionId", title, text,
      attachments_json AS "attachmentsJson", model_json AS "modelJson", access,
      tags_json AS "tagsJson", notes, pinned,
      repo_ids_json AS "repoIdsJson", worktrees, user_set_json AS "userSetJson",
      schedule_json AS "scheduleJson", last_launched_at AS "lastLaunchedAt",
      made_worktrees_json AS "madeWorktreesJson",
      created_by AS "createdBy", agent_saved_at AS "agentSavedAt",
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
            schedule:
              row.scheduleJson === null
                ? null
                : Schema.decodeUnknownSync(ScheduleJson)(row.scheduleJson),
            lastLaunchedAt: row.lastLaunchedAt,
            madeWorktrees: Schema.decodeUnknownSync(MadeWorktrees)(
              row.madeWorktreesJson,
            ),
            createdBy: row.createdBy,
            agentSavedAt: row.agentSavedAt,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          }),
        ];
      } catch {
        return [];
      }
    }),
  );

  const find = (id: string) =>
    Effect.map(SubscriptionRef.get(all), (drafts) =>
      drafts.find((draft) => draft.id === id),
    );

  const remove = (id: string) =>
    Effect.gen(function* () {
      yield* sql`DELETE FROM app_drafts WHERE id = ${id}`;
      yield* SubscriptionRef.update(all, (drafts) =>
        drafts.filter((draft) => draft.id !== id),
      );
    }).pipe(Effect.orDie);

  /** Removes these sessions' reply drafts in one change, as when they're deleted. */
  const removeReplies = (sessionIds: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      if (sessionIds.length === 0) return;
      const gone = new Set(sessionIds);
      yield* sql`DELETE FROM app_drafts WHERE session_id IN ${sql.in(sessionIds)}`;
      yield* SubscriptionRef.update(all, (drafts) =>
        drafts.filter(
          (draft) => draft.sessionId === null || !gone.has(draft.sessionId),
        ),
      );
    }).pipe(Effect.orDie);

  const write = (draft: Draft) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO app_drafts (
          id, session_id, title, text, attachments_json, model_json, access,
          tags_json, notes, pinned, repo_ids_json, worktrees, user_set_json,
          schedule_json, last_launched_at, made_worktrees_json, created_by,
          agent_saved_at, created_at, updated_at
        ) VALUES (
          ${draft.id},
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
          ${draft.schedule === null ? null : Schema.encodeSync(ScheduleJson)(draft.schedule)},
          ${draft.lastLaunchedAt},
          ${Schema.encodeSync(MadeWorktrees)(draft.madeWorktrees)},
          ${draft.createdBy},
          ${draft.agentSavedAt},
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
          schedule_json = excluded.schedule_json,
          last_launched_at = excluded.last_launched_at,
          made_worktrees_json = excluded.made_worktrees_json,
          created_by = excluded.created_by,
          agent_saved_at = excluded.agent_saved_at,
          updated_at = excluded.updated_at
      `;
      yield* SubscriptionRef.update(all, (drafts) => [
        ...drafts.filter((other) => other.id !== draft.id),
        draft,
      ]);
    }).pipe(Effect.orDie);

  /**
   * Saves a draft, by the user unless an agent's chat is given: the first
   * agent to save a new draft becomes its creator, and every save by an
   * agent stamps `agentSavedAt` so an open draft reloads.
   */
  const put = (id: string, given: DraftContent, agent: SessionId | null) =>
    Effect.gen(function* () {
      const limited = { ...given, notes: limitNotes(given.notes) };
      const content: DraftContent =
        limited.sessionId === null ? limited : { ...limited, schedule: null };
      const current = yield* find(id);
      const madeWorktrees = current?.madeWorktrees ?? [];
      if (isEmpty(content) && madeWorktrees.length === 0)
        return yield* remove(id);
      const now = new Date().toISOString();
      yield* write({
        id,
        ...content,
        lastLaunchedAt:
          content.schedule === null ? null : (current?.lastLaunchedAt ?? now),
        madeWorktrees,
        createdBy: current ? current.createdBy : agent,
        agentSavedAt: agent === null ? (current?.agentSavedAt ?? null) : now,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
      });
    });

  const save = (id: string, content: DraftContent) => put(id, content, null);

  /** Saves a draft as the agent of this chat (see `put`). */
  const saveByAgent = (id: string, content: DraftContent, agent: SessionId) =>
    put(id, content, agent);

  /**
   * Records that a draft started its chat, which took over its worktrees:
   * a one-off draft is used up, and a scheduled one waits for its next
   * time, holding none.
   */
  const markLaunched = (id: string) =>
    Effect.gen(function* () {
      const current = yield* find(id);
      if (!current) return;
      if (current.schedule === null) return yield* remove(id);
      yield* write({
        ...current,
        lastLaunchedAt: new Date().toISOString(),
        madeWorktrees: [],
      });
    });

  /**
   * Has a draft hold a worktree its launch just made, in place of any it
   * held of that repo. False if the draft is gone, so it can't.
   */
  const holdWorktree = (id: string, made: SessionRepo) =>
    Effect.gen(function* () {
      const current = yield* find(id);
      if (!current) return false;
      yield* write({
        ...current,
        madeWorktrees: [
          ...current.madeWorktrees.filter((held) => held.id !== made.id),
          made,
        ],
      });
      return true;
    });

  /** Stops a draft holding these worktrees (by path), as when they're cleaned up. */
  const releaseWorktrees = (id: string, paths: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      const current = yield* find(id);
      if (!current) return;
      const gone = new Set(paths);
      yield* write({
        ...current,
        madeWorktrees: current.madeWorktrees.filter(
          (held) => held.worktree === null || !gone.has(held.worktree),
        ),
      });
    });

  return {
    changes: SubscriptionRef.changes(all),
    current: SubscriptionRef.get(all),
    find,
    save,
    saveByAgent,
    remove,
    removeReplies,
    markLaunched,
    holdWorktree,
    releaseWorktrees,
  };
});

export type DraftsStore = Effect.Success<typeof makeDrafts>;

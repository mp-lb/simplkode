import {
  limitNotes,
  type RepoId,
  type SessionLabels,
  type SessionRepo,
} from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { sameLabels } from "./sameLabels.ts";

type Row = {
  readonly sessionId: string;
  readonly draftedBy: SessionId | null;
  readonly snoozedUntil: string | null;
  readonly archived: number;
  readonly archivedAt: string | null;
  readonly pinnedAt: string | null;
  readonly pinPosition: number | null;
  readonly tags: string;
  readonly repos: string;
  readonly readAt: string | null;
  readonly notes: string;
  readonly snoozeNote: string;
};

const none = (id: SessionId): SessionLabels => ({
  id,
  snoozedUntil: null,
  archived: false,
  archivedAt: null,
  pinnedAt: null,
  pinPosition: null,
  tags: [],
  repos: [],
  readAt: null,
  notes: "",
  snoozeNote: "",
});

/**
 * The app's labels for every session, stored in `app_session_labels` and
 * kept in memory so `labels` can follow them. A session with no labels has
 * no row. A session is snoozed, archived or pinned, at most one of them;
 * its tags and repos are independent of those.
 */
export const makeSessionLabels = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT session_id AS "sessionId", drafted_by AS "draftedBy", snoozed_until AS "snoozedUntil", archived,
      archived_at AS "archivedAt", pinned_at AS "pinnedAt", pin_position AS "pinPosition",
      tags, repos, read_at AS "readAt", notes, snooze_note AS "snoozeNote"
    FROM app_session_labels
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<SessionLabels>>(
    rows.map((row) => ({
      id: row.sessionId as SessionId,
      ...(row.draftedBy ? { draftedBy: row.draftedBy } : {}),
      snoozedUntil: row.snoozedUntil,
      archived: row.archived === 1,
      archivedAt: row.archivedAt,
      pinnedAt: row.pinnedAt,
      pinPosition: row.pinPosition,
      tags: JSON.parse(row.tags) as Array<string>,
      repos: JSON.parse(row.repos) as Array<SessionRepo>,
      readAt: row.readAt,
      notes: row.notes,
      snoozeNote: row.snoozeNote,
    })),
  );

  // One change at a time: each reads the labels, stores them, then
  // publishes them, so two at once would lose one.
  const lock = yield* Semaphore.make(1);

  /** Applies `change` to a session's current labels and stores the result. */
  const update = (
    id: SessionId,
    change: (
      current: SessionLabels,
      others: ReadonlyArray<SessionLabels>,
    ) => SessionLabels,
  ) =>
    Effect.gen(function* () {
      const everyone = yield* SubscriptionRef.get(all);
      const current = everyone.find((other) => other.id === id) ?? none(id);
      const changed = change(current, everyone);
      // Only an archived session has an archive date: unarchiving drops it.
      const labels = changed.archived
        ? changed
        : { ...changed, archivedAt: null };
      if (sameLabels(current, labels)) return;
      const empty = sameLabels(labels, none(id));
      yield* empty
        ? sql`DELETE FROM app_session_labels WHERE session_id = ${id}`
        : sql`
            INSERT INTO app_session_labels (session_id, drafted_by, snoozed_until, archived, archived_at, pinned_at, pin_position, tags, repos, read_at, notes, snooze_note)
            VALUES (
              ${id},
              ${labels.draftedBy ?? null},
              ${labels.snoozedUntil},
              ${labels.archived ? 1 : 0},
              ${labels.archivedAt},
              ${labels.pinnedAt},
              ${labels.pinPosition},
              ${JSON.stringify(labels.tags)},
              ${JSON.stringify(labels.repos)},
              ${labels.readAt},
              ${labels.notes},
              ${labels.snoozeNote}
            )
            ON CONFLICT (session_id) DO UPDATE SET
              drafted_by = excluded.drafted_by,
              snoozed_until = excluded.snoozed_until,
              archived = excluded.archived,
              archived_at = excluded.archived_at,
              pinned_at = excluded.pinned_at,
              pin_position = excluded.pin_position,
              tags = excluded.tags,
              repos = excluded.repos,
              read_at = excluded.read_at,
              notes = excluded.notes,
              snooze_note = excluded.snooze_note
          `;
      yield* SubscriptionRef.update(all, (labelsNow) => [
        ...labelsNow.filter((other) => other.id !== id),
        ...(empty ? [] : [labels]),
      ]);
    }).pipe(lock.withPermits(1), Effect.orDie);

  /** Changes the tags of every session that has `tag`, in one transaction. */
  const retag = (
    tag: string,
    change: (tags: ReadonlyArray<string>) => Array<string>,
  ) =>
    Effect.gen(function* () {
      const tagged = (yield* SubscriptionRef.get(all)).filter((labels) =>
        labels.tags.includes(tag),
      );
      yield* sql.withTransaction(
        Effect.forEach(
          tagged,
          (labels) =>
            update(labels.id, (current) => ({
              ...current,
              tags: change(current.tags),
            })),
          { discard: true },
        ),
      );
    }).pipe(Effect.orDie);

  return {
    changes: SubscriptionRef.changes(all),
    /** Every session's labels now. */
    current: SubscriptionRef.get(all),
    setDraftCreator: (id: SessionId, draftedBy: SessionId) =>
      update(id, (current) => ({ ...current, draftedBy })),
    /**
     * Snoozing a session unarchives and unpins it; a null `until` wakes it.
     * A `note` replaces the snooze note (blank clears it); without one the
     * note stays, so waking keeps it.
     */
    snooze: (id: SessionId, until: string | null, note?: string) =>
      update(id, (current) => {
        const snoozeNote =
          note === undefined ? current.snoozeNote : limitNotes(note);
        return until === null
          ? { ...current, snoozedUntil: null, snoozeNote }
          : {
              ...current,
              snoozedUntil: until,
              snoozeNote,
              archived: false,
              archivedAt: null,
              pinnedAt: null,
              pinPosition: null,
            };
      }),
    /** Archiving or unarchiving a session wakes it; archiving also unpins it and drops its snooze note. */
    archive: (id: SessionId, archived: boolean) =>
      update(id, (current) =>
        archived
          ? {
              ...current,
              snoozedUntil: null,
              archived: true,
              archivedAt: current.archivedAt ?? new Date().toISOString(),
              pinnedAt: null,
              pinPosition: null,
              snoozeNote: "",
            }
          : {
              ...current,
              snoozedUntil: null,
              archived: false,
              archivedAt: null,
            },
      ),
    /**
     * Pinning a session wakes and unarchives it and puts it last among the
     * pinned; pinning again keeps its place.
     */
    pin: (id: SessionId, pinned: boolean) =>
      update(id, (current, others) =>
        pinned
          ? {
              ...current,
              snoozedUntil: null,
              archived: false,
              archivedAt: null,
              pinnedAt: current.pinnedAt ?? new Date().toISOString(),
              pinPosition:
                current.pinPosition ??
                Math.max(
                  0,
                  ...others.flatMap((other) =>
                    other.pinPosition === null ? [] : [other.pinPosition],
                  ),
                ) + 1,
            }
          : { ...current, pinnedAt: null, pinPosition: null },
      ),
    /** Moves a pinned session among the pinned; one that isn't pinned stays as it is. */
    movePin: (id: SessionId, position: number) =>
      update(id, (current) =>
        current.pinnedAt === null
          ? current
          : { ...current, pinPosition: position },
      ),
    /** Drops every label of these sessions in one change, as when they're deleted. */
    forget: (ids: ReadonlyArray<SessionId>) =>
      Effect.gen(function* () {
        if (ids.length === 0) return;
        const gone = new Set<string>(ids);
        yield* sql`DELETE FROM app_session_labels WHERE session_id IN ${sql.in(ids)}`;
        yield* SubscriptionRef.update(all, (labelsNow) =>
          labelsNow.filter((other) => !gone.has(other.id)),
        );
      }).pipe(lock.withPermits(1), Effect.orDie),
    /** Replaces a session's notes; blank notes clear them, and they're cut off at the limit. */
    setNotes: (id: SessionId, notes: string) =>
      update(id, (current) => ({ ...current, notes: limitNotes(notes) })),
    /** Replaces a session's snooze note without touching the snooze; blank clears it. */
    setSnoozeNote: (id: SessionId, note: string) =>
      update(id, (current) => ({ ...current, snoozeNote: limitNotes(note) })),
    /** Marks a session read now, or unread. */
    markRead: (id: SessionId, read: boolean) =>
      update(id, (current) => ({
        ...current,
        readAt: read ? new Date().toISOString() : null,
      })),
    /** Renames a tag on every session that has it, in one transaction; a duplicate merges. */
    renameTag: (from: string, to: string) =>
      from === to
        ? Effect.void
        : retag(from, (tags) => [
            ...new Set(tags.map((tag) => (tag === from ? to : tag))),
          ]),
    /** Removes a tag from every session that has it, in one transaction. */
    deleteTag: (removed: string) =>
      retag(removed, (tags) => tags.filter((tag) => tag !== removed)),
    /** Replaces a session's tags, keeping the first of any duplicates. */
    setTags: (id: SessionId, tags: ReadonlyArray<string>) =>
      update(id, (current) => ({ ...current, tags: [...new Set(tags)] })),
    /** Adds tags to a session's own, skipping any it has already, ignoring case. */
    addTags: (id: SessionId, tags: ReadonlyArray<string>) =>
      update(id, (current) => {
        const had = new Set(current.tags.map((tag) => tag.toLowerCase()));
        return {
          ...current,
          tags: [
            ...current.tags,
            ...tags.filter((tag) => !had.has(tag.toLowerCase())),
          ],
        };
      }),
    /** Replaces the repos a session works on; a repo listed twice keeps its first entry. */
    setRepos: (id: SessionId, repos: ReadonlyArray<SessionRepo>) =>
      update(id, (current) => ({
        ...current,
        repos: repos.filter(
          (repo, index) =>
            repos.findIndex((other) => other.id === repo.id) === index,
        ),
      })),
    /** Takes a deleted repo off every session that works on it, in one transaction. */
    forgetRepo: (repoId: RepoId) =>
      Effect.gen(function* () {
        const linked = (yield* SubscriptionRef.get(all)).filter((labels) =>
          labels.repos.some((repo) => repo.id === repoId),
        );
        yield* sql.withTransaction(
          Effect.forEach(
            linked,
            (labels) =>
              update(labels.id, (current) => ({
                ...current,
                repos: current.repos.filter((repo) => repo.id !== repoId),
              })),
            { discard: true },
          ),
        );
      }).pipe(Effect.orDie),
  };
});

export type SessionLabelsStore = Effect.Success<typeof makeSessionLabels>;

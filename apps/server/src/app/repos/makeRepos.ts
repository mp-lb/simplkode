import { cloudRepos } from "./cloudRepos.ts";
import {
  Repo,
  RepoError,
  RepoId,
  Tag,
  type RepoContent,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { repoTypes } from "./repoTypes.ts";

type Row = {
  readonly id: string;
  readonly slug: string;
  readonly localPath: string;
  readonly remote: string | null;
  readonly type: string;
  readonly emoji: string;
  readonly description: string;
  readonly tagsJson: string;
  readonly setupCommand: string;
  readonly pinned: number;
  readonly createdAt: string;
  readonly updatedAt: string;
};

const Tags = Schema.fromJsonString(Schema.Array(Tag));
const decodeRepo = Schema.decodeUnknownSync(Repo);

/**
 * The repos the user has told the app about, stored in `app_repos` and kept
 * in memory so `repos` can follow them. Saving checks that the slug is
 * no other repo's (ignoring case) and the remote fits the type.
 */
export const makeRepos = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, slug, local_path AS "localPath", remote,
      type, emoji, description, tags_json AS "tagsJson", setup_command AS "setupCommand",
      pinned, created_at AS "createdAt", updated_at AS "updatedAt"
    FROM app_repos
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<Repo>>(
    rows.flatMap((row) => {
      try {
        return [
          decodeRepo({
            id: row.id,
            slug: row.slug,
            localPath: row.localPath,
            remote: row.remote,
            type: row.type,
            emoji: row.emoji,
            description: row.description,
            tags: Schema.decodeUnknownSync(Tags)(row.tagsJson),
            setupCommand: row.setupCommand,
            pinned: row.pinned !== 0,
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
      yield* sql`DELETE FROM app_repos WHERE id = ${id}`;
      yield* SubscriptionRef.update(all, (repos) =>
        repos.filter((repo) => repo.id !== id),
      );
    }).pipe(Effect.orDie);

  const check = (
    id: string,
    content: RepoContent,
    repos: ReadonlyArray<Repo>,
  ) =>
    Effect.gen(function* () {
      const slug = content.slug.toLowerCase();
      if (
        repos.some(
          (other) => other.id !== id && other.slug.toLowerCase() === slug,
        )
      )
        return yield* new RepoError({
          reason: "slug_taken",
          message: `Another repo has the slug ${content.slug}.`,
        });
      const problem = repoTypes[content.type].remoteProblem(content.remote);
      if (problem !== null)
        return yield* new RepoError({
          reason: "remote_mismatch",
          message: problem,
        });
    });

  /** Writes `repo` to the table and the live list, adding or replacing it. */
  const write = (repo: Repo) =>
    Effect.gen(function* () {
      yield* Effect.orDie(sql`
        INSERT INTO app_repos (
          id, slug, local_path, remote, type, emoji, description, tags_json, setup_command,
          pinned, created_at, updated_at
        ) VALUES (
          ${repo.id},
          ${repo.slug},
          ${repo.localPath},
          ${repo.remote},
          ${repo.type},
          ${repo.emoji},
          ${repo.description},
          ${Schema.encodeSync(Tags)(repo.tags)},
          ${repo.setupCommand},
          ${repo.pinned ? 1 : 0},
          ${repo.createdAt},
          ${repo.updatedAt}
        )
        ON CONFLICT (id) DO UPDATE SET
          slug = excluded.slug,
          local_path = excluded.local_path,
          remote = excluded.remote,
          type = excluded.type,
          emoji = excluded.emoji,
          description = excluded.description,
          tags_json = excluded.tags_json,
          setup_command = excluded.setup_command,
          pinned = excluded.pinned,
          updated_at = excluded.updated_at
      `);
      yield* SubscriptionRef.update(all, (repos) => [
        ...repos.filter((other) => other.id !== repo.id),
        repo,
      ]);
    });

  /** Adds a repo with a new id, and gives it back. */
  const create = (content: RepoContent) =>
    Effect.gen(function* () {
      const id = RepoId.make(crypto.randomUUID());
      yield* check(id, content, yield* SubscriptionRef.get(all));
      const now = new Date().toISOString();
      const repo: Repo = {
        id,
        ...content,
        tags: [...new Set(content.tags)],
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      yield* write(repo);
      return repo;
    });

  /** Repo `id` among `repos`, failing when it's gone. */
  const find = (id: RepoId, repos: ReadonlyArray<Repo>) => {
    const repo = repos.find((other) => other.id === id);
    return repo
      ? Effect.succeed(repo)
      : Effect.fail(
          new RepoError({
            reason: "not_found",
            message: "That repo no longer exists.",
          }),
        );
  };

  /** Replaces what repo `id` says, keeping its id, pin and when it was added. */
  const update = (id: RepoId, content: RepoContent) =>
    Effect.gen(function* () {
      const repos = yield* SubscriptionRef.get(all);
      const current = yield* find(id, repos);
      yield* check(id, content, repos);
      yield* write({
        ...current,
        ...content,
        tags: [...new Set(content.tags)],
        updatedAt: new Date().toISOString(),
      });
    });

  /** Pins repo `id` to the front of the repo list, or unpins it. */
  const setPinned = (id: RepoId, pinned: boolean) =>
    Effect.gen(function* () {
      const current = yield* find(id, yield* SubscriptionRef.get(all));
      if (current.pinned === pinned) return;
      yield* write({ ...current, pinned, updatedAt: new Date().toISOString() });
    });

  return {
    cloud: cloudRepos(sql, SubscriptionRef.get(all), write, remove),
    changes: SubscriptionRef.changes(all),
    get: SubscriptionRef.get(all),
    create,
    update,
    setPinned,
    remove,
  };
});

export type ReposStore = Effect.Success<typeof makeRepos>;

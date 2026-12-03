import {
  Repo,
  RepoError,
  RepoId,
  Tag,
  type RepoContent,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { repoTypes } from "./repoTypes.ts";

type Row = {
  readonly id: string;
  readonly slug: string;
  readonly localPath: string;
  readonly remoteUrl: string | null;
  readonly type: string;
  readonly tagsJson: string;
  readonly setupCommand: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

const Tags = Schema.fromJsonString(Schema.Array(Tag));
const decodeRepo = Schema.decodeUnknownSync(Repo);

/**
 * The repos the user has told the app about, stored in `app_repos` and kept
 * in memory so `repos` can follow them. Saving checks that the slug is
 * no other repo's (ignoring case) and the remote URL fits the type.
 */
export const makeRepos = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, slug, local_path AS "localPath", remote_url AS "remoteUrl",
      type, tags_json AS "tagsJson", setup_command AS "setupCommand",
      created_at AS "createdAt", updated_at AS "updatedAt"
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
            remoteUrl: row.remoteUrl,
            type: row.type,
            tags: Schema.decodeUnknownSync(Tags)(row.tagsJson),
            setupCommand: row.setupCommand,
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
      const problem = repoTypes[content.type].remoteProblem(content.remoteUrl);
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
          id, slug, local_path, remote_url, type, tags_json, setup_command,
          created_at, updated_at
        ) VALUES (
          ${repo.id},
          ${repo.slug},
          ${repo.localPath},
          ${repo.remoteUrl},
          ${repo.type},
          ${Schema.encodeSync(Tags)(repo.tags)},
          ${repo.setupCommand},
          ${repo.createdAt},
          ${repo.updatedAt}
        )
        ON CONFLICT (id) DO UPDATE SET
          slug = excluded.slug,
          local_path = excluded.local_path,
          remote_url = excluded.remote_url,
          type = excluded.type,
          tags_json = excluded.tags_json,
          setup_command = excluded.setup_command,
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
        createdAt: now,
        updatedAt: now,
      };
      yield* write(repo);
      return repo;
    });

  /** Replaces what repo `id` says, keeping its id and when it was added. */
  const update = (id: RepoId, content: RepoContent) =>
    Effect.gen(function* () {
      const repos = yield* SubscriptionRef.get(all);
      const current = repos.find((repo) => repo.id === id);
      if (!current)
        return yield* new RepoError({
          reason: "not_found",
          message: "That repo no longer exists.",
        });
      yield* check(id, content, repos);
      yield* write({
        ...current,
        ...content,
        tags: [...new Set(content.tags)],
        updatedAt: new Date().toISOString(),
      });
    });

  return {
    changes: SubscriptionRef.changes(all),
    get: SubscriptionRef.get(all),
    create,
    update,
    remove,
  };
});

export type ReposStore = Effect.Success<typeof makeRepos>;

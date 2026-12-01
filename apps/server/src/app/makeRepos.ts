import { Repo, Tag, type RepoContent } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

type Row = {
  readonly id: string;
  readonly slug: string;
  readonly localPath: string;
  readonly remoteUrl: string;
  readonly type: string;
  readonly tagsJson: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

const Tags = Schema.fromJsonString(Schema.Array(Tag));
const decodeRepo = Schema.decodeUnknownSync(Repo);

/**
 * The repos the user has told the app about, stored in `app_repos` and kept
 * in memory so `repos` can follow them. The table keeps slugs unique,
 * ignoring case; the app checks before saving.
 */
export const makeRepos = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT id, slug, local_path AS "localPath", remote_url AS "remoteUrl",
      type, tags_json AS "tagsJson",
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

  const save = (id: string, content: RepoContent) =>
    Effect.gen(function* () {
      const now = new Date().toISOString();
      const current = (yield* SubscriptionRef.get(all)).find(
        (repo) => repo.id === id,
      );
      const repo: Repo = {
        id,
        ...content,
        tags: [...new Set(content.tags)],
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
      };
      yield* sql`
        INSERT INTO app_repos (
          id, slug, local_path, remote_url, type, tags_json, created_at, updated_at
        ) VALUES (
          ${id},
          ${repo.slug},
          ${repo.localPath},
          ${repo.remoteUrl},
          ${repo.type},
          ${Schema.encodeSync(Tags)(repo.tags)},
          ${repo.createdAt},
          ${repo.updatedAt}
        )
        ON CONFLICT (id) DO UPDATE SET
          slug = excluded.slug,
          local_path = excluded.local_path,
          remote_url = excluded.remote_url,
          type = excluded.type,
          tags_json = excluded.tags_json,
          updated_at = excluded.updated_at
      `;
      yield* SubscriptionRef.update(all, (repos) => [
        ...repos.filter((other) => other.id !== id),
        repo,
      ]);
    }).pipe(Effect.orDie);

  return { changes: SubscriptionRef.changes(all), save, remove };
});

export type ReposStore = Effect.Success<typeof makeRepos>;

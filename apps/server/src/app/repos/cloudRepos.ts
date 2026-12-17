import { type CloudRepo, type Repo, RepoId } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import type * as SqlClient from "effect/sql/SqlClient";
import { join } from "node:path";

export function cloudRepos(
  sql: SqlClient.SqlClient,
  get: Effect.Effect<ReadonlyArray<Repo>>,
  write: (repo: Repo) => Effect.Effect<void>,
  remove: (id: string) => Effect.Effect<void>,
) {
  const deletions = (account: string) =>
    sql<{ slug: string; changedAt: number }>`
    SELECT slug, removed_at AS "changedAt" FROM app_cloud_repos
    WHERE account = ${account} AND removed_at IS NOT NULL
  `.pipe(Effect.orDie);

  return {
    snapshot: (account: string) =>
      Effect.gen(function* () {
        const repos: CloudRepo[] = [];
        for (const {
          type,
          slug,
          remote,
          emoji,
          description,
          tags,
          pinned,
          updatedAt,
        } of yield* get) {
          if (type === "github" && remote) {
            repos.push({
              slug,
              changedAt: Date.parse(updatedAt),
              value: { remote, emoji, description, tags, pinned },
            });
          }
        }
        for (const entry of yield* deletions(account))
          repos.push({ ...entry, value: null });
        return repos;
      }),
    merge: (
      account: string,
      incoming: ReadonlyArray<CloudRepo>,
      folder: string,
      forget: (id: RepoId) => Effect.Effect<void>,
    ) =>
      Effect.gen(function* () {
        let skipped = 0;
        for (const { slug, value, changedAt } of incoming) {
          const current = (yield* get).find(
            (repo) => repo.slug.toLowerCase() === slug.toLowerCase(),
          );
          if (current && current.type !== "github") {
            if (value) skipped++;
            continue;
          }
          if (current && Date.parse(current.updatedAt) > changedAt) continue;
          if (!value) {
            if (current) {
              yield* remove(current.id);
              yield* forget(current.id);
            }
            yield* sql`DELETE FROM app_cloud_repos WHERE account = ${account} AND slug = ${slug}`;
            continue;
          }
          if (!current || Date.parse(current.updatedAt) !== changedAt) {
            const updatedAt = new Date(changedAt).toISOString();
            if (
              !current &&
              (yield* deletions(account)).some(
                (d) =>
                  d.slug.toLowerCase() === slug.toLowerCase() &&
                  d.changedAt >= changedAt,
              )
            )
              continue;
            yield* write({
              id: current?.id ?? RepoId.make(crypto.randomUUID()),
              type: "github",
              slug,
              ...value,
              updatedAt,
              createdAt: current?.createdAt ?? updatedAt,
              localPath: current?.localPath ?? join(folder, slug),
              setupCommand: current?.setupCommand ?? "",
            });
          }
          yield* sql`INSERT INTO app_cloud_repos (account,slug) VALUES (${account},${slug})
          ON CONFLICT (account,slug) DO UPDATE SET removed_at = NULL WHERE removed_at IS NOT NULL`;
        }
        return skipped;
      }).pipe(Effect.orDie),
  };
}

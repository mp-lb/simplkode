import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** `acme/app` from a GitHub remote URL in any of Git's forms, or null. */
const githubRepo = (url: string) =>
  /^(?:[a-z+]+:\/\/)?(?:[^@/]+@)?(?:www\.)?github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i
    .exec(url.trim())
    ?.slice(1, 3)
    .join("/") ?? null;

/**
 * A repo's remote is kept in its type's own form, which the type turns
 * into URLs: `remote_url` becomes `remote`, and a GitHub repo's URL becomes
 * its owner and name, such as `acme/app`.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_repos RENAME COLUMN remote_url TO remote`;
  const rows = yield* sql<{ readonly id: string; readonly remote: string }>`
    SELECT id, remote FROM app_repos
    WHERE type = 'github' AND remote IS NOT NULL
  `;
  for (const { id, remote } of rows) {
    const repo = githubRepo(remote);
    if (repo !== null)
      yield* sql`UPDATE app_repos SET remote = ${repo} WHERE id = ${id}`;
  }
});

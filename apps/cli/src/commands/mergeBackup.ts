import { lstatSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  runMigrations,
  migrationManifest,
} from "@mp-lb/simplkode-server/persistence/Migrations";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import { CliError } from "../CliError.ts";
import { planFiles } from "./mergeFiles.ts";

// Projections are authoritative. Older events may already have been pruned.
// Count tables are maintained by the destination's insert triggers.
const tables = [
  "projection_threads",
  "projection_runs",
  "projection_run_attempts",
  "projection_nodes",
  "projection_provider_sessions",
  "projection_provider_threads",
  "projection_provider_turns",
  "projection_runtime_requests",
  "projection_messages",
  "projection_plans",
  "projection_turn_items",
  "projection_checkpoint_scopes",
  "projection_checkpoints",
  "projection_context_handoffs",
  "projection_context_transfers",
  "projection_subagents",
  "turn_item_positions",
  "projection_provider_session_bindings",
  "app_session_labels",
  "app_session_imports",
];

function owner(table: string) {
  if (table.startsWith("app_")) return "session_id";
  return table === "projection_context_transfers"
    ? "target_thread_id"
    : "thread_id";
}

function assertCompatible(db: DatabaseSync) {
  for (const schema of ["main", "incoming"]) {
    const rows = db
      .prepare(
        `SELECT migration_id,name FROM ${schema}.effect_sql_migrations ORDER BY migration_id`,
      )
      .all();

    if (
      JSON.stringify(rows.map((r) => [r.migration_id, r.name])) !==
      JSON.stringify(migrationManifest)
    )
      throw new CliError(
        "Merge requires a current database. Start the updated app once, then quit it.",
      );
    if (
      db
        .prepare(
          `SELECT 1 FROM ${schema}.projection_runs WHERE status NOT IN ('completed','interrupted','failed','cancelled','rolled_back') LIMIT 1`,
        )
        .get() ||
      db
        .prepare(
          `SELECT 1 FROM ${schema}.app_jobs WHERE state='running' LIMIT 1`,
        )
        .get()
    )
      throw new CliError("Cannot merge unfinished runs or background jobs.");
  }
}

// Compare both directions by primary key. A newer local message, label or
// deletion is a conflict even if the session UUID and title still match.
function compare(db: DatabaseSync, conflicts: Set<string>) {
  for (const table of tables) {
    const key = owner(table);
    const columns = db.prepare(`PRAGMA main.table_info(${table})`).all();

    const same = columns
      .sort((a, b) => Number(b.pk) - Number(a.pk))
      .map((c) => {
        if (!/^\w+$/.test(String(c.name)))
          throw new CliError("Unexpected database column.");
        return `a."${c.name}" IS b."${c.name}"`;
      })
      .join(" AND ");

    for (const [a, b] of [
      ["main", "incoming"],
      ["incoming", "main"],
    ]) {
      const rows = db
        .prepare(
          `SELECT DISTINCT a.${key} AS id FROM ${a}.${table} a
        WHERE a.${key} IN (SELECT id FROM common)
        AND NOT EXISTS (SELECT 1 FROM ${b}.${table} b WHERE ${same})`,
        )
        .all();

      for (const row of rows) conflicts.add(String(row.id));
    }
  }
}

function mapRepos(db: DatabaseSync) {
  // Preserve the destination's repo registry and setup commands. Reconnect
  // only known repos. Worktree ownership never transfers to another machine.
  const lookup =
    db.prepare(`SELECT local.id FROM incoming.app_repos src JOIN main.app_repos local
      ON local.id=src.id OR (local.slug=src.slug AND local.remote=src.remote)
      WHERE src.id=? AND local.remote IS src.remote
      ORDER BY local.id=src.id DESC LIMIT 1`);

  const update = db.prepare(
    "UPDATE incoming.app_session_labels SET repos=? WHERE session_id=?",
  );

  const unlinked: string[] = [];

  for (const row of db
    .prepare(
      "SELECT session_id,repos FROM incoming.app_session_labels WHERE repos!='[]'",
    )
    .all()) {
    const repos = JSON.parse(String(row.repos)) as {
      id: string;
      worktree: string | null;
    }[];

    const mapped = [];

    for (const repo of repos) {
      const match = lookup.get(repo.id);

      if (!match) {
        unlinked.push(String(row.session_id));
        continue;
      }

      mapped.push({ id: match.id, worktree: null });
    }

    update.run(JSON.stringify(mapped), row.session_id!);
  }

  return unlinked;
}

// Never splice an imported child into a different version of its parent.
// Keep related additions out of this transaction and show their IDs too.
function skipDependentChats(
  db: DatabaseSync,
  added: Set<string>,
  conflicts: Set<string>,
) {
  const blocked = new Set(conflicts);

  const edges = db
    .prepare(
      `SELECT thread_id AS parent,child_thread_id AS child FROM incoming.projection_subagents
    WHERE child_thread_id IS NOT NULL
    UNION SELECT source_thread_id,target_thread_id FROM incoming.projection_context_transfers
    UNION SELECT b.thread_id,s.thread_id FROM incoming.projection_provider_session_bindings b
      JOIN incoming.projection_provider_sessions s USING(provider_session_id) WHERE s.thread_id IS NOT NULL
    UNION SELECT thread_id,json_extract(payload_json,'$.lineage.rootThreadId')
    FROM incoming.projection_threads WHERE json_type(payload_json,'$.lineage.rootThreadId')='text'`,
    )
    .all();

  let changed = true;
  const remove = db.prepare("DELETE FROM additions WHERE id=?");
  const skipped: string[] = [];

  while (changed) {
    changed = false;

    for (const row of edges) {
      const ids = [String(row.parent), String(row.child)];
      if (!ids.some((id) => blocked.has(id))) continue;

      for (const id of ids)
        if (added.delete(id)) {
          blocked.add(id);
          remove.run(id);
          skipped.push(id);
          changed = true;
        }
    }
  }

  return skipped.sort();
}

function insertChats(db: DatabaseSync) {
  for (const table of tables) {
    db.exec(`INSERT INTO main.${table} SELECT * FROM incoming.${table}
      WHERE ${owner(table)} IN (SELECT id FROM additions)`);
  }

  // Local sequences are per database. Keep stream versions and UUIDs,
  // assigning a new, ordered tail to only the imported streams.
  db.exec(`
    CREATE TEMP TABLE event_map(old INTEGER PRIMARY KEY, fresh INTEGER UNIQUE);
    INSERT INTO event_map SELECT sequence,
      (SELECT coalesce(max(seq),0) FROM main.sqlite_sequence WHERE name='orchestration_events') +
      row_number() OVER (ORDER BY sequence)
      FROM incoming.orchestration_events WHERE stream_id IN (SELECT id FROM additions);
    INSERT INTO main.orchestration_events
      SELECT m.fresh,e.event_id,e.stream_id,e.stream_version,e.event_type,e.occurred_at,e.command_id,
        e.causation_event_id,e.correlation_id,e.actor_kind,e.payload_json,e.metadata_json
      FROM event_map m JOIN incoming.orchestration_events e ON e.sequence=m.old ORDER BY m.fresh;
    INSERT INTO main.orchestration_command_receipts
      SELECT r.command_id,r.aggregate_id,r.accepted_at,m.fresh,r.status,r.error,r.command_type
      FROM incoming.orchestration_command_receipts r JOIN event_map m ON r.result_sequence=m.old
      WHERE r.aggregate_id IN (SELECT id FROM additions);
    UPDATE main.projection_metadata SET last_sequence=(SELECT max(fresh) FROM event_map)
      WHERE projection_name='thread-projections' AND EXISTS(SELECT 1 FROM event_map);
    INSERT INTO main.token_usage_turns SELECT u.* FROM incoming.token_usage_turns u
      JOIN incoming.projection_provider_turns t USING(provider_turn_id)
      WHERE t.thread_id IN (SELECT id FROM additions);
  `);
}

export async function mergeBackup(
  root: string,
  data: string,
  codex: string,
  dryRun: boolean,
) {
  const local = join(data, "state.sqlite");
  const source = join(root, "data", "state.sqlite");
  if (
    !lstatSync(data, { throwIfNoEntry: false })?.isDirectory() ||
    !lstatSync(local, { throwIfNoEntry: false })?.isFile()
  )
    throw new CliError(
      "No local chat database. Use backup restore for a fresh installation.",
    );
  await Effect.runPromise(
    runMigrations().pipe(
      Effect.provide(NodeSqliteClient.layer({ filename: source })),
    ),
  );

  const db = new DatabaseSync(local);
  let files: ReturnType<typeof planFiles> | undefined;

  try {
    db.prepare("ATTACH DATABASE ? AS incoming").run(source);
    db.exec("BEGIN IMMEDIATE");
    assertCompatible(db);
    db.exec(`
      CREATE TEMP TABLE additions(id TEXT PRIMARY KEY);
      CREATE TEMP TABLE common(id TEXT PRIMARY KEY);
      INSERT INTO additions SELECT thread_id FROM incoming.projection_threads
        WHERE deleted_at IS NULL AND thread_id NOT IN (SELECT thread_id FROM main.projection_threads);
      INSERT INTO common SELECT thread_id FROM incoming.projection_threads
        WHERE deleted_at IS NULL AND thread_id IN (SELECT thread_id FROM main.projection_threads);
    `);

    const ids = (table: string) =>
      new Set(
        db
          .prepare("SELECT id FROM " + table)
          .all()
          .map((r) => String(r.id)),
      );

    const added = ids("additions");
    const shared = ids("common");
    const conflicts = new Set<string>();
    const unlinked = mapRepos(db);
    if (shared.size) compare(db, conflicts);
    const owners = new Map<string, string>();
    const native = `SELECT thread_id,json_extract(payload_json,'$.nativeThreadRef.nativeId') AS native FROM`;

    for (const row of db
      .prepare(
        `${native} incoming.projection_provider_threads WHERE driver='codex'`,
      )
      .all()) {
      const id = String(row.thread_id);
      if (!added.has(id) && !shared.has(id)) continue;

      if (
        typeof row.native === "string" &&
        /^[a-f0-9-]{36}$/.test(row.native)
      ) {
        if (owners.has(row.native) && owners.get(row.native) !== id)
          throw new CliError(`Ambiguous Codex owner for ${id}`);
        owners.set(row.native, id);
      }
    }

    for (const row of db
      .prepare(
        `${native} main.projection_provider_threads WHERE driver='codex'`,
      )
      .all()) {
      const owner = owners.get(String(row.native));
      if (owner && owner !== row.thread_id)
        throw new CliError(`Codex ID conflict for ${owner}`);
    }

    files = planFiles(root, data, codex, added, shared, conflicts, owners);

    const skipped =
      added.size && conflicts.size
        ? skipDependentChats(db, added, conflicts)
        : [];

    if (skipped.length)
      files = planFiles(root, data, codex, added, new Set(), conflicts, owners);

    if (added.size) {
      try {
        insertChats(db);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("UNIQUE constraint failed")
        )
          throw new CliError(
            `Conflicting record IDs. No chats were merged. ${error.message}`,
          );
        throw error;
      }
    }

    if (dryRun || !added.size) db.exec("ROLLBACK");
    else {
      files.install();
      db.exec("COMMIT");
    }

    return {
      skipped,
      added: added.size,
      duplicates: shared.size - conflicts.size,
      conflicts: [...conflicts].sort(),
      unlinked: unlinked.filter((id) => added.has(id)).length,
    };
  } catch (error) {
    files?.rollback();
    throw error;
  } finally {
    db.close();
  }
}

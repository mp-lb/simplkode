import type { DatabaseSync } from "node:sqlite";
// Projections are authoritative. Older events may already have been pruned.
// Count tables are maintained by the destination's insert triggers.
export const chatTables = [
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

export function chatOwnerColumn(table: string) {
  if (table.startsWith("app_")) return "session_id";
  return table === "projection_context_transfers"
    ? "target_thread_id"
    : "thread_id";
}

export type Omissions = {
  ids: Set<string>;
  uploads: Set<string>;
  archived: number;
};

// Use the app's archive flag, not the engine's unrelated thread status.
// Descendants can live in their parent's working folder without their own label.
export function selectOmissions(
  db: DatabaseSync,
  includeArchived: boolean,
): Omissions {
  const ids = new Set<string>();
  const uploads = new Set<string>();

  if (!includeArchived) {
    for (const row of db
      .prepare("SELECT session_id FROM app_session_labels WHERE archived=1")
      .all())
      ids.add(String(row.session_id));
  }

  const archived = ids.size;
  if (!archived) return { ids, uploads, archived };

  const descendants = db.prepare(`WITH RECURSIVE omitted(id) AS (
    SELECT session_id FROM app_session_labels WHERE archived=1
    UNION SELECT s.child_thread_id FROM projection_subagents s JOIN omitted ON s.thread_id=omitted.id WHERE s.child_thread_id IS NOT NULL
  ) SELECT id FROM omitted`);

  for (const row of descendants.all()) ids.add(String(row.id));

  const kept = new Set<string>();

  for (const row of db
    .prepare(
      `SELECT session_id,json_extract(a.value,'$.id') AS upload
    FROM app_drafts, json_each(attachments_json) a`,
    )
    .all()) {
    (ids.has(String(row.session_id)) ? uploads : kept).add(String(row.upload));
  }

  for (const id of kept) uploads.delete(id);
  return { ids, uploads, archived };
}

// Only called on the private SQLite snapshot, before its final VACUUM.
export function removeOmitted(db: DatabaseSync, omitted: Omissions) {
  if (!omitted.ids.size) return;
  db.exec("BEGIN; CREATE TEMP TABLE omitted(id TEXT PRIMARY KEY)");
  const add = db.prepare("INSERT INTO omitted VALUES (?)");
  for (const id of omitted.ids) add.run(id);

  const upload = db.prepare(
    "DELETE FROM session_uploads WHERE attachment_id=?",
  );

  for (const id of omitted.uploads) upload.run(id);
  db.exec(`
    DELETE FROM token_usage_turns WHERE provider_turn_id IN (
      SELECT provider_turn_id FROM projection_provider_turns WHERE thread_id IN omitted);
    DELETE FROM orchestration_events WHERE stream_id IN omitted;
    DELETE FROM orchestration_command_receipts WHERE aggregate_id IN omitted;
    DELETE FROM effect_outbox WHERE thread_id IN omitted;
    DELETE FROM app_drafts WHERE session_id IN omitted;
    DELETE FROM app_jobs WHERE json_extract(task,'$.sessionId') IN omitted
      OR EXISTS (SELECT 1 FROM json_each(task,'$.sessionIds') WHERE value IN omitted);
    DELETE FROM projection_subagents WHERE child_thread_id IN omitted;
    DELETE FROM projection_context_transfers WHERE source_thread_id IN omitted;
  `);

  for (const table of chatTables)
    db.exec(`DELETE FROM ${table} WHERE ${chatOwnerColumn(table)} IN omitted`);
  db.exec(`DELETE FROM projection_turn_item_counts WHERE thread_id IN omitted;
    DELETE FROM projection_thread_item_counts WHERE thread_id IN omitted;
    COMMIT;`);
}

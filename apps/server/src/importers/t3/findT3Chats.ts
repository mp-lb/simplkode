// @effect-diagnostics nodeBuiltinImport:off - a one-off read of another app's files.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import type { ImportableChat } from "@mp-lb/simplkode-app";
import { claudeProjectsDir } from "../claude/claudeProjectsDir.ts";
import { indexClaudeTranscripts } from "../claude/indexClaudeTranscripts.ts";

interface ThreadRow {
  readonly thread_id: string;
  readonly title: string;
  readonly updated_at: string;
  readonly archived_at: string | null;
  readonly working: number;
  readonly project: string | null;
  readonly payload_json: string;
}

/** The Claude session behind a T3 chat's current provider thread. */
const claudeSessionId = (payload: string): string | null => {
  const thread = JSON.parse(payload) as {
    readonly nativeThreadRef?: { readonly nativeId?: unknown } | null;
  };
  const id = thread.nativeThreadRef?.nativeId;
  return typeof id === "string" ? id : null;
};

/**
 * T3 Code's chats on this machine that can be imported, newest first. It
 * reads T3's database (`$T3CODE_HOME/userdata/statev2.sqlite`, by default
 * under `~/.t3`) without changing it, and keeps the chats that ran Claude and
 * whose Claude transcript is still on disk. Subagent threads are left out.
 */
export const findT3Chats = (): ReadonlyArray<
  Omit<ImportableChat, "imported">
> => {
  const t3Home = process.env.T3CODE_HOME?.trim() || join(homedir(), ".t3");
  const databasePath = join(t3Home, "userdata", "statev2.sqlite");
  if (!existsSync(databasePath)) return [];
  const transcripts = indexClaudeTranscripts(claudeProjectsDir());

  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const rows = database
      .prepare(
        `SELECT t.thread_id, t.title, t.updated_at, t.archived_at,
                NULLIF(p.title, 'No project') AS project, pt.payload_json,
                EXISTS (
                  SELECT 1 FROM orchestration_v2_projection_runs r
                  WHERE r.thread_id = t.thread_id AND r.status = 'running'
                ) AS working
         FROM orchestration_v2_projection_threads t
         JOIN orchestration_v2_projection_provider_threads pt
           ON pt.provider_thread_id = t.active_provider_thread_id
         LEFT JOIN projection_projects p ON p.project_id = t.project_id
         WHERE t.deleted_at IS NULL
           AND t.default_provider = 'claudeAgent'
           AND json_extract(t.payload_json, '$.lineage.relationshipToParent') IS NULL
         ORDER BY t.updated_at DESC`,
      )
      .all() as unknown as ReadonlyArray<ThreadRow>;
    return rows.flatMap((row): Array<Omit<ImportableChat, "imported">> => {
      const sessionId = claudeSessionId(row.payload_json);
      const transcript =
        sessionId === null ? undefined : transcripts.get(sessionId);
      return transcript === undefined
        ? []
        : [
            {
              id: row.thread_id,
              source: `t3:${row.thread_id}`,
              title: row.title,
              project: row.project,
              updatedAt: row.updated_at,
              archived: row.archived_at !== null,
              working: row.working === 1,
              transcript,
            },
          ];
    });
  } finally {
    database.close();
  }
};

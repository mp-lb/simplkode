// Simplcode dev tool (not from T3 Code): moves chats from the dev app to the
// installed app, one at a time, while both are in use.
//
//   pnpm --filter @mp-lb/simplcode-server move-dev-chats            lists the dev app's chats
//   pnpm --filter @mp-lb/simplcode-server move-dev-chats <id> ...   moves those chats
//
// Moving a chat imports its Claude transcript into the installed app, as the
// T3 import does, so the agent carries on from it, and copies its tags, notes
// and pin. The dev app is only read. Moving a chat again replaces the earlier
// copy. Quit the installed app first: this runs its server on its data.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { makeAppClient } from "@mp-lb/simplcode-app";
import {
  makeSessionsClient,
  sessionsSocketUrl,
  type SessionId,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";

import { readyModel } from "./dev/readyModel.ts";
import { startDevServer } from "./dev/startDevServer.ts";

// The env overrides are for trying it on copies.
const devData =
  process.env.MOVE_DEV_DATA ?? join(homedir(), "Documents", "Simplcode Dev");
const prodData =
  process.env.MOVE_PROD_DATA ?? join(homedir(), "Documents", "Simplcode");
const prodHome =
  process.env.MOVE_PROD_HOME ??
  join(homedir(), ".config", "Simplcode", "server");
const claudeProjects = join(homedir(), ".claude", "projects");

/** Where a moved chat came from, so moving it again replaces the copy. */
const sourceOf = (id: string) => `simplcode-dev:${id}`;

interface DevChat {
  readonly id: string;
  readonly title: string;
  readonly updatedAt: string;
  readonly status: string | null;
  readonly archived: boolean;
  readonly pinned: boolean;
  readonly tags: ReadonlyArray<string>;
  readonly notes: string;
  /** The Claude session it runs, whose transcript is `<nativeId>.jsonl`. */
  readonly nativeId: string;
}

const readDevChats = (): ReadonlyArray<DevChat> => {
  const db = new DatabaseSync(join(devData, "state.sqlite"), {
    readOnly: true,
  });
  const rows = db
    .prepare(
      `SELECT t.thread_id AS id, t.title, t.updated_at AS updatedAt,
        (SELECT status FROM projection_runs r WHERE r.thread_id = t.thread_id
          ORDER BY ordinal DESC LIMIT 1) AS status,
        (SELECT payload_json FROM projection_provider_threads p
          WHERE p.thread_id = t.thread_id AND p.driver = 'claudeAgent'
          ORDER BY updated_at DESC LIMIT 1) AS providerThread,
        l.archived, l.pinned_at AS pinnedAt, l.tags, l.notes
      FROM projection_threads t
      LEFT JOIN app_session_labels l ON l.session_id = t.thread_id
      WHERE t.deleted_at IS NULL
        AND t.thread_id NOT IN (
          SELECT child_thread_id FROM projection_subagents
          WHERE child_thread_id IS NOT NULL)
      ORDER BY t.updated_at DESC`,
    )
    .all() as Array<Record<string, string | number | null>>;
  db.close();

  return rows.map((row) => {
    const providerThread = row.providerThread
      ? (JSON.parse(String(row.providerThread)) as {
          nativeThreadRef?: { nativeId?: string };
        })
      : null;

    return {
      id: String(row.id),
      title: String(row.title ?? ""),
      updatedAt: String(row.updatedAt),
      status: row.status === null ? null : String(row.status),
      archived: row.archived === 1,
      pinned: row.pinnedAt !== null && row.pinnedAt !== undefined,
      tags: row.tags ? (JSON.parse(String(row.tags)) as Array<string>) : [],
      notes: String(row.notes ?? ""),
      nativeId: providerThread?.nativeThreadRef?.nativeId ?? String(row.id),
    };
  });
};

/** The chats the installed app already has from the dev app, by dev id. */
const readMoved = (): ReadonlySet<string> => {
  const file = join(prodData, "state.sqlite");
  if (!existsSync(file)) return new Set();
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = db
      .prepare(
        `SELECT source FROM app_session_imports WHERE source LIKE 'simplcode-dev:%'`,
      )
      .all() as Array<{ source: string }>;

    return new Set(
      rows.map((row) => row.source.slice("simplcode-dev:".length)),
    );
  } catch {
    return new Set();
  } finally {
    db.close();
  }
};

/** A chat's Claude transcript, wherever Claude filed it (by working folder). */
const findTranscript = (nativeId: string): string | null => {
  for (const folder of readdirSync(claudeProjects)) {
    const file = join(claudeProjects, folder, `${nativeId}.jsonl`);
    if (existsSync(file)) return file;
  }

  return null;
};

const busy = (chat: DevChat) =>
  chat.status === "running" || chat.status === "waiting";

const chats = readDevChats();
const ids = process.argv.slice(2);

if (ids.length === 0) {
  const moved = readMoved();
  for (const chat of chats) {
    const marks = [
      moved.has(chat.id) ? "moved" : null,
      chat.archived ? "archived" : null,
      chat.pinned ? "pinned" : null,
      busy(chat) ? chat.status : null,
      findTranscript(chat.nativeId) ? null : "no transcript",
    ].filter((mark) => mark !== null);
    const tags = chat.tags.length > 0 ? ` #${chat.tags.join(" #")}` : "";
    console.log(
      `${chat.id}  ${chat.updatedAt.slice(0, 10)}  ${chat.title}${tags}${
        marks.length > 0 ? `  [${marks.join(", ")}]` : ""
      }`,
    );
  }
  process.exit(0);
}

const picked = ids.map((id) => {
  const chat = chats.find((candidate) => candidate.id === id);
  if (!chat)
    throw new Error(`No dev chat ${id}. Run with no ids to list them.`);

  return chat;
});

const server = await startDevServer(3796, prodHome, prodData).catch(
  (error: unknown) => {
    console.error(
      `Couldn't start the installed app's server (${String(error)}). Quit Simplcode and try again.`,
    );
    process.exit(1);
  },
);

const url = (path?: string) =>
  sessionsSocketUrl({
    httpBaseUrl: server.httpBaseUrl,
    bearerToken: Effect.succeed(server.bearerToken),
    ...(path ? { path } : {}),
  });

const program = Effect.gen(function* () {
  const client = yield* makeSessionsClient(url());
  const app = yield* makeAppClient(url("/app"));
  const model = yield* readyModel(client, "claude");

  for (const chat of picked) {
    if (busy(chat)) {
      console.log(`skipped (${chat.status}): ${chat.title}`);
      continue;
    }
    const file = findTranscript(chat.nativeId);
    if (!file) {
      console.log(`skipped (no Claude transcript): ${chat.title}`);
      continue;
    }

    const id: SessionId = yield* client.import({
      transcript: file,
      model,
      ...(chat.title.trim() ? { title: chat.title.trim() } : {}),
    });
    yield* app.recordImport({ id, source: sourceOf(chat.id) });
    // One at a time, as each change rewrites the chat's labels.
    if (chat.tags.length > 0) yield* app.setTags({ id, tags: chat.tags });
    if (chat.notes.trim() !== "")
      yield* app.setNotes({ id, notes: chat.notes });
    if (chat.pinned) yield* app.pin({ id, pinned: true });
    if (chat.archived) yield* app.archive({ id, archived: true });
    console.log(`moved: ${chat.title}`);
  }
});

try {
  await Effect.runPromise(Effect.scoped(program));
} finally {
  await server.stop();
}
process.exit(0);

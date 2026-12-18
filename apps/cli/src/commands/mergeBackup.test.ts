import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "@mp-lb/simplkode-server/persistence/Migrations";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import { afterEach, it, expect, vi } from "vitest";
import { backup } from "./backup.ts";

vi.mock("node:fs", async (original) => {
  const mod = await original<typeof fs>();
  return { ...mod, linkSync: vi.fn(mod.linkSync) };
});

const roots: string[] = [];
afterEach(() => {
  vi.mocked(fs.linkSync).mockClear();
  for (const root of roots.splice(0))
    fs.rmSync(root, { recursive: true, force: true });
});

const native = "01a2862b-0010-7a13-814c-6a1572450b3f";

const rollout = join(
  "sessions",
  "2026",
  "12",
  "18",
  "rollout-2026-12-18T05-41-34-" + native + ".jsonl",
);

async function profile(ids: string[]) {
  const home = fs.mkdtempSync(join(tmpdir(), "merge-test-"));
  roots.push(home);
  const data = join(home, "data");
  const codexHome = join(home, "codex");
  const stateDir = join(home, "userdata");
  const filename = join(data, "state.sqlite");
  const folder = (id: string) => join(data, "chats", "codex", id, "work");
  fs.mkdirSync(data);
  await Effect.runPromise(
    runMigrations().pipe(Effect.provide(NodeSqliteClient.layer({ filename }))),
  );

  const db = new DatabaseSync(filename);

  try {
    for (const id of ids) {
      fs.mkdirSync(folder(id), { recursive: true });
      fs.writeFileSync(join(folder(id), "notes"), id);
      db.prepare(
        `INSERT INTO projection_threads(thread_id,title,default_provider,runtime_mode,interaction_mode,created_at,updated_at,payload_json)
        VALUES(?,?,'codex','default','default','a','a',?)`,
      ).run(id, id, JSON.stringify({ cwd: folder(id) }));

      db.prepare(
        "INSERT INTO app_session_labels(session_id,notes) VALUES (?,?)",
      ).run(id, id);

      db.prepare(
        `INSERT INTO projection_messages(message_id,thread_id,role,streaming,created_at,updated_at,payload_json)
        VALUES(?,?,'user',0,'a','a','{}')`,
      ).run("msg-" + id, id);

      const event = db
        .prepare(
          `INSERT INTO orchestration_events(event_id,stream_id,stream_version,event_type,occurred_at,actor_kind,payload_json,metadata_json)
          VALUES(?,?,0,'thread.created','a','user','{}','{}')`,
        )
        .run("event-" + id, id);

      db.prepare(
        `INSERT INTO orchestration_command_receipts(command_id,aggregate_id,accepted_at,result_sequence,status)
        VALUES(?,?,'a',?,'ok')`,
      ).run("command-" + id, id, event.lastInsertRowid);

      if (id === "added") {
        db.prepare(
          `INSERT INTO projection_provider_threads(provider_thread_id,thread_id,provider,status,updated_at,payload_json,driver)
          VALUES('provider-added',?,'codex','idle','a',?,'codex')`,
        ).run(id, JSON.stringify({ nativeThreadRef: { nativeId: native } }));

        fs.mkdirSync(join(codexHome, "sessions", "2026", "12", "18"), {
          recursive: true,
        });

        fs.writeFileSync(
          join(codexHome, rollout),
          JSON.stringify({
            type: "session_meta",
            payload: { cwd: folder(id) },
          }) + "\n",
        );
      }
    }

    db.exec(
      "UPDATE projection_metadata SET last_sequence=(SELECT count(*) FROM orchestration_events)",
    );
  } finally {
    db.close();
  }

  const file = join(home, "backup.zip");
  const options = { home, codexHome, stateDir, dev: false };

  const sql = (query: string) => {
    const handle = new DatabaseSync(filename);

    try {
      return handle.prepare(query).all();
    } finally {
      handle.close();
    }
  };

  return {
    sql,
    data,
    folder,
    codexHome,
    file,
    create: (includeArchived = false) =>
      backup({
        ...options,
        file,
        action: "create",
        dryRun: false,
        includeArchived,
      }),
    merge: async (source: string, dryRun = false) => {
      const report = await backup({
        ...options,
        file: source,
        action: "merge",
        dryRun,
      });

      if (!("merge" in report)) throw new Error("Missing merge result");
      return report.merge;
    },
  };
}

it("previews, merges disjoint histories, preserves local settings and repeats idempotently", async () => {
  const from = await profile(["added", "same"]);
  const to = await profile(["local", "same"]);
  to.sql("INSERT INTO app_settings VALUES(1,'local')");
  await from.create();

  const expected = {
    skipped: [],
    added: 1,
    duplicates: 1,
    conflicts: [],
    unlinked: 0,
  };

  expect(await to.merge(from.file, true)).toEqual(expected);
  expect(fs.existsSync(to.folder("added"))).toBe(false);
  expect(to.sql("SELECT count(*) AS n FROM projection_threads")).toEqual([
    { n: 2 },
  ]);

  expect(await to.merge(from.file)).toEqual(expected);
  expect(to.sql("SELECT settings_json FROM app_settings")).toEqual([
    { settings_json: "local" },
  ]);

  expect(
    to.sql(
      "SELECT result_sequence FROM orchestration_command_receipts WHERE aggregate_id='added'",
    ),
  ).toEqual([{ result_sequence: 3 }]);

  expect(to.sql("SELECT last_sequence FROM projection_metadata")).toEqual([
    { last_sequence: 3 },
  ]);

  expect(fs.readFileSync(join(to.folder("added"), "notes"), "utf8")).toBe(
    "added",
  );

  expect(
    JSON.parse(fs.readFileSync(join(to.codexHome, rollout), "utf8")).payload
      .cwd,
  ).toBe(to.folder("added"));

  expect(await to.merge(from.file)).toEqual({
    ...expected,
    added: 0,
    duplicates: 2,
  });
});

it("keeps local edits and tombstones while adding unrelated sessions", async () => {
  const from = await profile(["added", "changed", "deleted", "file"]);
  const to = await profile(["changed", "deleted", "file"]);
  to.sql(
    "UPDATE projection_threads SET deleted_at='now' WHERE thread_id='deleted'",
  );

  to.sql(
    "UPDATE app_session_labels SET notes='newer' WHERE session_id='changed'",
  );

  fs.writeFileSync(join(to.folder("file"), "notes"), "local");
  await from.create();
  expect(await to.merge(from.file)).toMatchObject({
    added: 1,
    conflicts: ["changed", "deleted", "file"],
  });

  expect(
    to.sql("SELECT notes FROM app_session_labels WHERE session_id='changed'"),
  ).toEqual([{ notes: "newer" }]);

  expect(fs.readFileSync(join(to.folder("file"), "notes"), "utf8")).toBe(
    "local",
  );
});

it("rolls back database and files if file installation fails", async () => {
  const from = await profile(["added"]);
  const to = await profile(["local"]);
  await from.create();
  const actual = await vi.importActual<typeof fs>("node:fs");
  vi.mocked(fs.linkSync)
    .mockImplementationOnce(actual.linkSync)
    .mockImplementationOnce(() => {
      throw new Error("disk full");
    });

  await expect(to.merge(from.file)).rejects.toThrow("disk full");
  expect(fs.existsSync(to.folder("added"))).toBe(false);
  expect(to.sql("SELECT thread_id FROM projection_threads")).toEqual([
    { thread_id: "local" },
  ]);

  expect((await to.merge(from.file))?.added).toBe(1);
});

it("rejects an unrelated message ID collision without writing any chat", async () => {
  const from = await profile(["added"]);
  const to = await profile(["local"]);
  to.sql("UPDATE projection_messages SET message_id='msg-added'");
  await from.create();
  await expect(to.merge(from.file)).rejects.toThrow(/UNIQUE/);
  expect(to.sql("SELECT thread_id FROM projection_threads")).toEqual([
    { thread_id: "local" },
  ]);

  expect(fs.existsSync(to.folder("added"))).toBe(false);
});

it("does not attach a new subagent to a conflicting local parent", async () => {
  const from = await profile(["added", "parent", "independent"]);
  const to = await profile(["parent"]);
  from.sql(`INSERT INTO projection_subagents(subagent_id,thread_id,parent_node_id,provider,child_thread_id,origin,status,updated_at,payload_json)
    VALUES('sub','parent','node','codex','added','delegated','completed','a','{}')`);

  await from.create();
  expect(await to.merge(from.file)).toMatchObject({
    added: 1,
    skipped: ["added"],
    conflicts: ["parent"],
  });

  expect(fs.existsSync(to.folder("added"))).toBe(false);
  expect(fs.existsSync(join(to.codexHome, rollout))).toBe(false);
  expect(fs.existsSync(to.folder("independent"))).toBe(true);
});

it("relinks matching repositories by remote and leaves the destination setup alone", async () => {
  const from = await profile(["added"]);
  const to = await profile(["local"]);

  for (const [p, id] of [
    [from, "old"],
    [to, "new"],
  ] as const) {
    p.sql(
      `INSERT INTO app_repos(id,slug,local_path,remote,created_at,updated_at,setup_command) VALUES('${id}','repo','~/Work/repo','team/repo','a','a','${id}')`,
    );
  }

  from.sql(
    `UPDATE app_session_labels SET repos='[{"id":"old","worktree":null}]'`,
  );

  await from.create();
  await to.merge(from.file);
  expect(
    to.sql("SELECT repos FROM app_session_labels WHERE session_id='added'"),
  ).toEqual([{ repos: '[{"id":"new","worktree":null}]' }]);

  expect(to.sql("SELECT setup_command FROM app_repos")).toEqual([
    { setup_command: "new" },
  ]);
});

it("detects different Codex rollouts with the same native ID even under a different date", async () => {
  const from = await profile(["added"]);
  const to = await profile(["local"]);
  const path = join(to.codexHome, rollout.replace("2026", "2025"));
  fs.mkdirSync(join(to.codexHome, "sessions", "2025", "12", "18"), {
    recursive: true,
  });

  fs.writeFileSync(path, "another thread");
  await from.create();
  await expect(to.merge(from.file, true)).rejects.toThrow(/File conflict/);
  expect(fs.readFileSync(path, "utf8")).toBe("another thread");
  expect(fs.existsSync(to.folder("added"))).toBe(false);
});

it("migrates the staged backup and leaves the original ZIP unchanged", async () => {
  const from = await profile(["added"]);
  const to = await profile(["local"]);
  from.sql("ALTER TABLE app_session_labels DROP COLUMN drafted_by");
  from.sql("DELETE FROM effect_sql_migrations WHERE migration_id=37");
  await from.create();
  const archive = fs.readFileSync(from.file);
  expect((await to.merge(from.file))?.added).toBe(1);
  expect(fs.readFileSync(from.file).equals(archive)).toBe(true);
});

it.each([false, true])(
  "filters archived sessions and their files together (includeArchived=%s)",
  async (includeArchived) => {
    const src = await profile(["active", "added", "child"]);
    const dst = await profile(["local"]);
    src.sql(
      "UPDATE app_session_labels SET archived=1 WHERE session_id='added'",
    );

    src.sql(`INSERT INTO projection_subagents(subagent_id,thread_id,parent_node_id,provider,child_thread_id,origin,status,updated_at,payload_json)
    VALUES('sub','added','node','codex','child','delegated','completed','a','{}')`);

    src.sql(
      `INSERT INTO app_drafts(id,session_id,text,attachments_json,created_at,updated_at) VALUES('reply','added','draft','[{"id":"pending-photo"}]','a','a')`,
    );

    const sourceData = src.data;
    fs.mkdirSync(join(sourceData, "uploads"));
    fs.writeFileSync(join(sourceData, "uploads", "pending-photo.png"), "photo");
    const result = await src.create(includeArchived);
    expect(result).toMatchObject({
      archivedSkipped: includeArchived ? 0 : 1,
      included: includeArchived ? 1 : 0,
      missing: 0,
    });

    const unpacked = join(sourceData, "..", "unpacked");
    fs.mkdirSync(unpacked);
    const { readZip } = await import("./backupZip.ts");
    await readZip(unpacked, src.file);

    const db = new DatabaseSync(join(unpacked, "data", "state.sqlite"), {
      readOnly: true,
    });

    try {
      for (const table of [
        "projection_threads",
        "projection_messages",
        "app_session_labels",
        "orchestration_events",
        "orchestration_command_receipts",
      ]) {
        expect(db.prepare("SELECT count(*) AS n FROM " + table).get()?.n).toBe(
          includeArchived ? 3 : 1,
        );
      }

      expect(db.prepare("SELECT count(*) AS n FROM app_drafts").get()?.n).toBe(
        includeArchived ? 1 : 0,
      );
    } finally {
      db.close();
    }

    expect(
      fs.existsSync(join(unpacked, "data", "uploads", "pending-photo.png")),
    ).toBe(includeArchived);

    expect(
      fs.existsSync(join(unpacked, "data", "chats", "codex", "added")),
    ).toBe(includeArchived);

    expect(
      fs.existsSync(join(unpacked, "data", "chats", "codex", "child")),
    ).toBe(includeArchived);

    expect(fs.existsSync(join(unpacked, rollout))).toBe(includeArchived);
    expect((await dst.merge(src.file))?.added).toBe(includeArchived ? 3 : 1);
    expect(
      dst.sql("SELECT session_id FROM app_session_labels WHERE archived=1"),
    ).toEqual(includeArchived ? [{ session_id: "added" }] : []);

    expect(src.sql("SELECT count(*) AS n FROM projection_threads")).toEqual([
      { n: 3 },
    ]);

    expect(fs.existsSync(src.folder("added"))).toBe(true);
  },
);

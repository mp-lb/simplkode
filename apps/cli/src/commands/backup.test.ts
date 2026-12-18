import * as fs from "node:fs";
vi.mock("node:fs", async (original) => {
  const mod = await original<typeof fs>();
  return { ...mod, copyFileSync: vi.fn(mod.copyFileSync) };
});

import { pathMapper } from "./backupPaths.ts";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, it, vi } from "vitest";
import { backup } from "./backup.ts";

const roots: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const home = mkdtempSync(join(tmpdir(), "backup test "));
  roots.push(home);
  const data = join(home, "data");
  const codexHome = join(home, "codex");
  const sessions = join(codexHome, "sessions");
  const file = join(home, "backup.simplkode");
  const stateDir = join(home, "userdata");
  const input = { home, codexHome, file, stateDir, dev: false, dryRun: false };
  const id = "01a2862b-0010-7a13-814c-6a1572450b3f";
  const day = join(sessions, "2026", "12", "18");
  const transcript = join(day, "rollout-2026-12-18T05-41-34-" + id + ".jsonl");
  mkdirSync(day, { recursive: true });
  writeFileSync(transcript, "native");
  writeFileSync(transcript.replace(id, id.slice(0, -1) + "a"), "unrelated");
  writeFileSync(join(codexHome, "auth.json"), "private");
  const work = join(data, "chats", "codex", "one", "work");
  mkdirSync(work, { recursive: true });
  writeFileSync(join(work, "notes"), "hello");
  const db = new DatabaseSync(join(data, "state.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE auth_sessions(token); INSERT INTO auth_sessions VALUES ('private');
    CREATE TABLE app_settings(id); CREATE TABLE app_synced_settings(id); CREATE TABLE app_locks(id);
    CREATE TABLE app_jobs(state); CREATE TABLE projection_runs(status);
    CREATE TABLE app_session_labels(session_id,archived);
    CREATE TABLE projection_provider_threads(thread_id,driver,payload_json);
    INSERT INTO projection_provider_threads VALUES ('one','codex','{"nativeThreadRef":{"nativeId":"${id}"}}');`);

  db.close();
  const create = () => backup({ ...input, action: "create" });

  const restore = (dryRun = false) =>
    backup({ ...input, action: "restore", dryRun });

  const move = () => {
    renameSync(data, data + ".old");
    renameSync(sessions, sessions + ".old");
  };

  return {
    input,
    create,
    restore,
    move,
    work,
    transcript,
    file,
    data,
    sessions,
    stateDir,
  };
}

it("restores only linked transcripts and strips machine state from a WAL database", async () => {
  const f = fixture();
  expect(await f.create()).toMatchObject({ included: 1, missing: 0 });
  await expect(f.create()).rejects.toThrow(/replace/);
  await expect(f.restore()).rejects.toThrow(/replace/);
  f.move();
  await f.restore(true);
  expect(existsSync(f.data)).toBe(false);
  expect(existsSync(f.sessions)).toBe(false);
  await f.restore();
  expect(readFileSync(f.transcript, "utf8")).toBe("native");
  expect(readFileSync(join(f.work, "notes"), "utf8")).toBe("hello");
  const db = new DatabaseSync(join(f.data, "state.sqlite"));
  expect(db.prepare("select * from auth_sessions").all()).toEqual([]);
  db.close();
});

it("rejects a truncated archive without installing either folder", async () => {
  const f = fixture();
  await f.create();
  f.move();
  writeFileSync(f.file, readFileSync(f.file).subarray(0, 100));
  await expect(f.restore()).rejects.toThrow();
  expect(existsSync(f.data)).toBe(false);
  expect(existsSync(f.sessions)).toBe(false);
});

it("skips links and reports missing transcripts, preserving unrelated sessions", async () => {
  const f = fixture();
  symlinkSync(f.transcript, join(f.work, "link"));
  rmSync(f.transcript);
  expect(await f.create()).toMatchObject({
    included: 0,
    missing: 1,
    skipped: 1,
  });

  renameSync(f.data, f.data + ".old");
  await f.restore();
  expect(existsSync(join(f.work, "link"))).toBe(false);
});

it("leaves an existing Codex folder untouched", async () => {
  const f = fixture();
  await f.create();
  renameSync(f.data, f.data + ".old");
  writeFileSync(f.transcript, "newer");
  await expect(f.restore()).rejects.toThrow(/replace/);
  expect(readFileSync(f.transcript, "utf8")).toBe("newer");
  expect(existsSync(f.data)).toBe(false);
});

it("refuses a running server even before it publishes a runtime file", async () => {
  const f = fixture();
  mkdirSync(f.stateDir);
  const owner = new DatabaseSync(join(f.stateDir, "server-owner.sqlite"));

  try {
    owner.exec("BEGIN EXCLUSIVE");
    await expect(f.create()).rejects.toThrow(/already owns/);
    expect(existsSync(f.file)).toBe(false);
  } finally {
    owner.close();
  }
});

it("rejects changed contents even when the archive is well formed", async () => {
  const f = fixture();
  await f.create();
  f.move();
  const { readZip } = await import("./backupZip.ts");
  const { create } = await import("tar");
  const cwd = f.data + ".unpacked";
  mkdirSync(cwd);
  await readZip(cwd, f.file);
  writeFileSync(
    join(cwd, "data", "chats", "codex", "one", "work", "notes"),
    "changed",
  );

  create({ cwd, file: f.file, sync: true, gzip: true }, [
    "manifest.json",
    "data",
    "sessions",
  ]);

  await expect(f.restore()).rejects.toThrow(/checksum/);
  expect(existsSync(f.data)).toBe(false);
  expect(existsSync(f.sessions)).toBe(false);
});

it("rejects a symlink inside an archive", async () => {
  const f = fixture();
  f.move();
  const { create } = await import("tar");
  const cwd = f.data + ".unpacked";
  mkdirSync(cwd);
  symlinkSync(f.data + ".old", join(cwd, "data"));
  create({ cwd, file: f.file, sync: true, gzip: true }, ["data"]);
  await expect(f.restore()).rejects.toThrow(/Unsafe/);
  expect(existsSync(f.data)).toBe(false);
});

it("creates a dated ZIP in the selected directory", async () => {
  const f = fixture();

  const { file } = await backup({
    ...f.input,
    action: "create",
    file: f.input.home,
  });

  expect(file).toMatch(/simplkode-.*\.zip$/);
  expect(readFileSync(file).subarray(0, 4)).toEqual(Buffer.from("PK\x03\x04"));
});

it.each(["queued", "starting", "running", "waiting"])(
  "blocks %s runs",
  async (status) => {
    const f = fixture();
    const db = new DatabaseSync(join(f.data, "state.sqlite"));
    db.prepare("INSERT INTO projection_runs VALUES (?)").run(status);
    db.close();
    await expect(f.create()).rejects.toThrow(/stop all agents/);
    expect(existsSync(f.file)).toBe(false);
  },
);

it.each(["transcript", "database", "new file"])(
  "discards the snapshot on a concurrent change to %s",
  async (kind) => {
    const f = fixture();
    const copy = (await vi.importActual<typeof fs>("node:fs")).copyFileSync;
    vi.mocked(fs.copyFileSync).mockImplementationOnce((src, dst, mode) => {
      copy(src, dst, mode);
      if (kind === "database") {
        const db = new DatabaseSync(join(f.data, "state.sqlite"));
        db.exec("INSERT INTO auth_sessions VALUES ('new')");
        db.close();
      } else if (kind === "transcript")
        writeFileSync(f.transcript, "another turn");
      else writeFileSync(join(f.work, "new"), "changed");
    });

    await expect(f.create()).rejects.toThrow(/Source changed/);
    expect(existsSync(f.file)).toBe(false);
  },
);

it("maps Windows and POSIX home and data paths in both directions", () => {
  const win = {
    windows: true,
    home: "C:\\Users\\A",
    data: "D:\\data",
    codex: "C:\\Users\\A\\.codex",
  };

  const mac = {
    windows: false,
    home: "/Users/b",
    data: "/Users/b/Documents/simplkode",
    codex: "/Users/b/.codex",
  };

  expect(pathMapper(win, mac)("~/Work/repo")).toBe("/Users/b/Work/repo");
  expect(pathMapper(win, mac)("D:\\data\\chats\\one")).toBe(
    "/Users/b/Documents/simplkode/chats/one",
  );

  expect(pathMapper(mac, win)("/Users/b/Work/my project")).toBe(
    "C:\\Users\\A\\Work\\my project",
  );

  expect(() => pathMapper(win, mac)("D:\\data-old\\one")).toThrow(/outside/);
});

it("relocates staged paths without editing chat messages", async () => {
  const f = fixture();
  const db = new DatabaseSync(join(f.data, "state.sqlite"));
  db.exec(`CREATE TABLE projection_threads(payload_json);
    CREATE TABLE projection_provider_sessions(payload_json);
    CREATE TABLE projection_checkpoint_scopes(payload_json);
    CREATE TABLE orchestration_events(event_type,payload_json);
    CREATE TABLE app_repos(local_path);`);

  const payload = JSON.stringify({ cwd: f.work, text: f.work });
  db.prepare("INSERT INTO projection_threads VALUES (?)").run(payload);
  db.prepare(
    "INSERT INTO orchestration_events VALUES ('thread.created',?)",
  ).run(payload);

  db.close();
  writeFileSync(
    f.transcript,
    JSON.stringify({ type: "session_meta", payload: { cwd: f.work } }) + "\n",
  );

  await f.create();
  const home = join(f.input.home, "new");
  await backup({
    ...f.input,
    home,
    stateDir: join(home, "userdata"),
    codexHome: join(home, "codex"),
    action: "restore",
  });

  const moved = new DatabaseSync(join(home, "data", "state.sqlite"));
  const cwd = join(home, "data", "chats", "codex", "one", "work");

  for (const table of ["projection_threads", "orchestration_events"]) {
    expect(
      JSON.parse(
        String(
          moved.prepare("SELECT payload_json FROM " + table).get()
            ?.payload_json,
        ),
      ),
    ).toEqual({ cwd, text: f.work });
  }

  moved.close();
  expect(
    JSON.parse(readFileSync(f.transcript.replace(f.input.home, home), "utf8"))
      .payload.cwd,
  ).toBe(cwd);
});

it.skipIf(process.platform === "win32")(
  "rejects Windows device names before publishing",
  async () => {
    const f = fixture();
    writeFileSync(join(f.work, "con.txt"), "unsafe");
    await expect(f.create()).rejects.toThrow(/Non-portable/);
    expect(existsSync(f.file)).toBe(false);
  },
);

it("blocks open background jobs", async () => {
  const f = fixture();
  const db = new DatabaseSync(join(f.data, "state.sqlite"));
  db.exec("INSERT INTO app_jobs VALUES ('running')");
  db.close();
  await expect(f.create()).rejects.toThrow(/background jobs/);
  expect(existsSync(f.file)).toBe(false);
});

it("rejects a bad staged copy even when the source stays unchanged", async () => {
  const f = fixture();
  const copy = (await vi.importActual<typeof fs>("node:fs")).copyFileSync;
  vi.mocked(fs.copyFileSync).mockImplementationOnce((src, dst, mode) => {
    copy(src, dst, mode);
    writeFileSync(dst, Buffer.alloc(fs.statSync(dst).size));
  });

  await expect(f.create()).rejects.toThrow(/Source changed/);
  expect(existsSync(f.file)).toBe(false);
});

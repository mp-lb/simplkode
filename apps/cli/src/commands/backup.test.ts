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
import { afterEach, expect, it } from "vitest";
import { backup } from "./backup.ts";

const roots: string[] = [];
afterEach(() => {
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
    CREATE TABLE app_jobs(state);
    CREATE TABLE projection_provider_threads(driver,payload_json);
    INSERT INTO projection_provider_threads VALUES ('codex','{"nativeThreadRef":{"nativeId":"${id}"}}');`);
  db.close();
  const create = () => backup({ ...input, action: "create" });
  const restore = (dryRun = false) =>
    backup({ ...input, action: "restore", dryRun });
  const move = () => {
    renameSync(data, data + ".old");
    renameSync(sessions, sessions + ".old");
  };
  return {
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
  const { create, extract } = await import("tar");
  const cwd = f.data + ".unpacked";
  mkdirSync(cwd);
  extract({ cwd, file: f.file, sync: true });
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

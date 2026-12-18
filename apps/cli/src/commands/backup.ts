import { holdServerOwnershipLock } from "@mp-lb/simplkode-server/serverOwnership";
import * as Effect from "effect/Effect";
import { createHash } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import * as Schema from "effect/Schema";
import { extract } from "tar";
import {
  selectOmissions,
  removeOmitted,
  type Omissions,
} from "./backupChats.ts";
import { mergeBackup } from "./mergeBackup.ts";
import { relocate } from "./backupPaths.ts";
import { readZip, writeZip, portablePart } from "./backupZip.ts";
import { CliError } from "../CliError.ts";

const Manifest = Schema.Struct({
  version: Schema.Literals([1, 2]),
  home: Schema.optional(Schema.String),
  windows: Schema.optional(Schema.Boolean),
  data: Schema.String,
  codex: Schema.String,
  digest: Schema.String,
  skipped: Schema.Number,
  missing: Schema.Number,
});

const rollout =
  /^sessions\/\d{4}\/\d{2}\/\d{2}\/rollout-[\dT-]+-([a-f0-9-]{36})\.jsonl$/;

const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });

const directory = (path: string) =>
  mkdirSync(path, { recursive: true, mode: 0o700 });

function requireFresh(path: string) {
  if (stat(path))
    throw new CliError(`Already exists, refusing to replace ${path}`);
}

function threadIds(db: DatabaseSync, omitted?: Omissions) {
  const rows = db
    .prepare(
      `SELECT thread_id,json_extract(payload_json, '$.nativeThreadRef.nativeId') AS id
      FROM projection_provider_threads WHERE driver = 'codex'`,
    )
    .all();

  return new Set(
    rows
      .filter((row) => !omitted?.ids.has(String(row.thread_id)))
      .map((row) => row.id)
      .filter(
        (id): id is string =>
          typeof id === "string" && /^[a-f0-9-]{36}$/.test(id),
      ),
  );
}

function database(path: string, omitted?: Omissions) {
  const db = new DatabaseSync(path, { readOnly: !omitted });

  try {
    if (omitted) {
      removeOmitted(db, omitted);
      // Remove machine state in the private copy. VACUUM also drops free pages.
      db.exec(`DELETE FROM auth_sessions;
        DELETE FROM app_settings;
        DELETE FROM app_synced_settings;
        DELETE FROM app_locks;
        VACUUM;`);
    }

    if (db.prepare("PRAGMA quick_check").get()?.quick_check !== "ok")
      throw new CliError("Database integrity check failed.");
    if (db.prepare("SELECT 1 FROM app_jobs WHERE state = 'running'").get())
      throw new CliError("Finish background jobs before backing up.");
    return threadIds(db);
  } finally {
    db.close();
  }
}

function hashFile(
  path: string,
  hash: ReturnType<typeof createHash>,
  buffer: Buffer,
) {
  const fd = openSync(path, "r");

  try {
    for (;;) {
      const length = readSync(fd, buffer);
      if (!length) break;
      hash.update(buffer.subarray(0, length));
    }
  } finally {
    closeSync(fd);
  }
}

// Hash paths and file contents in a deterministic order without buffering large databases.
function inventory(root: string, ids: Set<string>, portable = true) {
  const hash = createHash("sha256");
  const buffer = Buffer.alloc(1024 * 1024);
  const found = new Set<string>();

  function visit(name: string) {
    const path = join(root, name);
    const info = lstatSync(path);
    const key = portable ? name.normalize("NFC") : name;

    if (info.isDirectory()) {
      hash.update(JSON.stringify([key, "directory"]));
      for (const child of readdirSync(path).sort(
        portable
          ? (a, b) => (a.normalize("NFC") < b.normalize("NFC") ? -1 : 1)
          : undefined,
      ))
        visit(name + "/" + child);
      return;
    }

    if (!info.isFile()) throw new CliError("Unexpected file type.");

    if (name.startsWith("sessions/")) {
      const id = rollout.exec(name)?.[1];
      if (!id || !ids.has(id) || found.has(id))
        throw new CliError("Unexpected Codex transcript.");
      found.add(id);
    }

    hash.update(JSON.stringify([key, info.size]));
    hashFile(path, hash, buffer);
  }

  visit("data");
  visit("sessions");
  return {
    digest: hash.digest("hex"),
    included: found.size,
    missing: ids.size - found.size,
  };
}

function validName(name: string) {
  return name
    .split("/")
    .every(
      (part) =>
        part &&
        part !== "." &&
        part !== ".." &&
        part.toLowerCase() !== ".secret" &&
        !/[\\:\0]/.test(part),
    );
}

// Take two inventories around SQLite's point-in-time copy. Any external
// writer changing a selected file, the set of files or the DB invalidates the cut.
function sources(
  data: string,
  codex: string,
  ids: Set<string>,
  omitted: Omissions,
) {
  const buffer = Buffer.alloc(1024 * 1024);
  const contents = createHash("sha256");
  const entries: { from: string; name: string; folder: boolean }[] = [];
  const hash = createHash("sha256");
  let skipped = 0;

  function visit(base: string, name: string, depth: number) {
    if (name.split("/").some((part) => part.toLowerCase() === ".secret")) {
      skipped++;
      return;
    }

    if (!name.split("/").every(portablePart))
      throw new CliError(`Non-portable archive path: ${name}`);
    const from = join(base, name);
    const info = lstatSync(from, { bigint: true, throwIfNoEntry: false });

    if (!info) {
      if (depth === 0) return;
      throw new CliError("Source changed during backup. Retry when idle.");
    }

    if (!info.isFile() && !info.isDirectory()) {
      skipped++;
      return;
    }

    if (base === codex && (depth < 4 ? !info.isDirectory() : !info.isFile()))
      throw new CliError("Unexpected Codex sessions layout.");
    const dest = base === data ? "data/" + name : name;
    hash.update(
      JSON.stringify([
        dest,
        info.dev.toString(),
        info.ino.toString(),
        info.size.toString(),
        info.mtimeNs.toString(),
        info.ctimeNs.toString(),
      ]),
    );

    if (base !== codex || info.isFile())
      entries.push({ from, name: dest, folder: info.isDirectory() });

    if (!info.isDirectory()) {
      contents.update(JSON.stringify([dest, info.size.toString()]));
      hashFile(from, contents, buffer);
      return;
    }

    for (const child of readdirSync(from).sort()) {
      if (base === data) {
        if (depth === 1 && name.startsWith("chats/") && omitted.ids.has(child))
          continue;
        if (
          name === "uploads" &&
          (omitted.ids.has(child.slice(0, 36)) ||
            omitted.uploads.has(child.split(".")[0]!))
        )
          continue;
      }

      const next = name + "/" + child;

      if (base === codex) {
        if (depth < 3) {
          if (!(depth === 0 ? /^\d{4}$/ : /^\d{2}$/).test(child)) continue;
        } else {
          const id = rollout.exec(next)?.[1];
          if (!id || !ids.has(id)) continue;
        }
      }

      visit(base, next, depth + 1);
    }
  }

  for (const name of ["chats", "uploads"]) visit(data, name, 0);
  visit(codex, "sessions", 0);
  return {
    entries,
    skipped,
    digest: hash.digest("hex"),
    contents: contents.digest("hex"),
  };
}

function snapshot(
  root: string,
  data: string,
  codex: string,
  includeArchived: boolean,
) {
  directory(join(root, "data"));
  directory(join(root, "sessions"));
  const source = join(data, "state.sqlite");
  const original = stat(source);
  if (!original?.isFile()) throw new CliError(`Missing database at ${source}`);
  const path = join(root, "data", "state.sqlite");
  const db = new DatabaseSync(source, { readOnly: true });
  let skipped = 0;
  let omitted: Omissions;

  try {
    const version = () => db.prepare("PRAGMA data_version").get()?.data_version;
    const start = version();
    if (
      db
        .prepare(
          "SELECT 1 FROM projection_runs WHERE status NOT IN ('completed','interrupted','failed','cancelled','rolled_back') LIMIT 1",
        )
        .get()
    )
      throw new CliError("Finish or stop all agents before backing up.");
    if (db.prepare("SELECT 1 FROM app_jobs WHERE state = 'running'").get())
      throw new CliError("Finish background jobs before backing up.");
    omitted = selectOmissions(db, includeArchived);
    const linked = threadIds(db, omitted);
    const before = sources(data, codex, linked, omitted);
    skipped = before.skipped;
    db.prepare("VACUUM INTO ?").run(path);

    for (const entry of before.entries) {
      const to = join(root, entry.name);

      if (entry.folder) directory(to);
      else {
        directory(dirname(to));
        copyFileSync(entry.from, to);
      }
    }

    // Some network and removable filesystems expose coarse timestamps.
    // Compare the staged bytes to both reads, even for same-size edits.
    const staged = createHash("sha256");
    const buffer = Buffer.alloc(1024 * 1024);

    for (const entry of before.entries) {
      if (entry.folder) continue;
      const to = join(root, entry.name);
      staged.update(
        JSON.stringify([entry.name, lstatSync(to).size.toString()]),
      );

      hashFile(to, staged, buffer);
    }

    const after = sources(data, codex, linked, omitted);
    const current = stat(source);
    if (
      before.contents !== staged.digest("hex") ||
      before.contents !== after.contents ||
      before.digest !== after.digest ||
      before.skipped !== after.skipped ||
      current?.ino !== original.ino ||
      current.dev !== original.dev ||
      start !== version()
    )
      throw new CliError("Source changed during backup. Retry when idle.");
  } finally {
    db.close();
  }

  const ids = database(path, omitted);
  const result = inventory(root, ids);
  writeFileSync(
    join(root, "manifest.json"),
    JSON.stringify({
      version: 2,
      includeArchived,
      archivedSkipped: omitted.archived,
      home: homedir(),
      windows: process.platform === "win32",
      data,
      codex,
      skipped,
      ...result,
    }),
  );

  return { ...result, skipped, archivedSkipped: omitted.archived };
}

async function unpack(root: string, file: string, data: string, codex: string) {
  const header = Buffer.alloc(2);
  const fd = openSync(file, "r");

  try {
    readSync(fd, header);
  } finally {
    closeSync(fd);
  }

  if (header.toString() === "PK") await readZip(root, file);
  else {
    const seen = new Set<string>();
    extract({
      file,
      cwd: root,
      sync: true,
      strict: true,
      preserveOwner: false,
      chmod: false,
      filter(path, entry) {
        const name = path.replace(/\/$/, "");
        if (
          !validName(name) ||
          seen.has(name) ||
          !("type" in entry) ||
          !["File", "Directory"].includes(entry.type) ||
          !/^(manifest\.json|data|data\/state\.sqlite|data\/(chats|uploads)(\/.*)?|sessions(\/.*)?)$/.test(
            name,
          )
        )
          throw new CliError("Unsafe or unexpected archive entry.");
        seen.add(name);
        return true;
      },
    });
  }

  const manifest = Schema.decodeUnknownSync(Schema.fromJsonString(Manifest))(
    readFileSync(join(root, "manifest.json"), "utf8"),
  );

  if (
    manifest.version === 1 &&
    (manifest.data !== data || manifest.codex !== codex)
  )
    throw new CliError(
      "This backup requires the original Simplkode and Codex folder paths.",
    );
  const ids = database(join(root, "data", "state.sqlite"));
  const result = inventory(root, ids, manifest.version === 2);
  if (result.digest !== manifest.digest || result.missing !== manifest.missing)
    throw new CliError("Backup checksum mismatch.");

  if (manifest.version === 2) {
    if (!manifest.home || manifest.windows === undefined)
      throw new CliError("Missing source paths.");
    await relocate(
      root,
      { ...manifest, home: manifest.home, windows: manifest.windows },
      { data, codex, home: homedir(), windows: process.platform === "win32" },
    );
  }

  return { ...result, skipped: manifest.skipped };
}

type BackupInput = {
  action: "create" | "restore" | "merge";
  file: string;
  home?: string | undefined;
  dev: boolean;
  stateDir: string;
  dryRun: boolean;
  codexHome?: string;
  includeArchived?: boolean;
};

export function backup(input: BackupInput) {
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* holdServerOwnershipLock(
          join(input.stateDir, "server-runtime.json"),
        );

        return yield* Effect.tryPromise({
          try: () => runOffline(input),
          catch: (cause) =>
            new CliError(
              cause instanceof Error ? cause.message : String(cause),
            ),
        });
      }),
    ),
  );
}

async function runOffline(input: BackupInput) {
  const data = resolve(
    input.home
      ? join(input.home, "data")
      : join(homedir(), "Documents", input.dev ? "simplkode dev" : "simplkode"),
  );

  const codex = resolve(
    input.codexHome ?? (process.env.CODEX_HOME || join(homedir(), ".codex")),
  );

  const target = resolve(input.file);

  const file =
    input.action === "create" && stat(target)?.isDirectory()
      ? join(
          target,
          "simplkode-" +
            new Date().toISOString().replace(/[:.]/g, "-") +
            ".zip",
        )
      : target;

  const sessions = join(codex, "sessions");

  const creating = input.action === "create";
  if (creating) {
    if (input.dryRun)
      throw new CliError("--dry-run applies to restore or merge.");
    requireFresh(file);
    if (file.startsWith(data + sep) || file.startsWith(sessions + sep))
      throw new CliError("Save the backup outside the source folders.");
  } else if (input.action === "restore") requireFresh(data);
  const parent = dirname(creating ? file : data);
  if (!creating) directory(parent);

  // Keep the unsanitized snapshot off the destination drive.
  const root = mkdtempSync(
    join(creating ? tmpdir() : parent, ".simplkode-backup-"),
  );

  try {
    if (creating) {
      const report = snapshot(
        root,
        data,
        codex,
        input.includeArchived ?? false,
      );

      const output = mkdtempSync(join(parent, ".simplkode-output-"));

      try {
        const archive = join(output, "backup.zip");
        await writeZip(root, archive);
        linkSync(archive, file);
      } finally {
        rmSync(output, { recursive: true, force: true });
      }

      return { ...report, file };
    }

    const report = await unpack(root, file, data, codex);

    if (input.action === "merge") {
      const merge = await mergeBackup(root, data, codex, input.dryRun);
      return { ...report, file, merge };
    }

    if (report.included) requireFresh(sessions);
    if (report.included && stat(codex) && !lstatSync(codex).isDirectory())
      throw new CliError("Expected a regular Codex home directory.");
    if (
      report.included &&
      stat(codex) &&
      lstatSync(root).dev !== lstatSync(codex).dev
    )
      throw new CliError("Restore requires both folders on one filesystem.");
    if (input.dryRun) return { ...report, file };
    requireFresh(data);

    if (report.included) {
      directory(codex);

      requireFresh(sessions);
      renameSync(join(root, "sessions"), sessions);
    }

    try {
      renameSync(join(root, "data"), data);
    } catch (error) {
      if (report.included) renameSync(sessions, join(root, "sessions"));
      throw error;
    }

    return { ...report, file };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

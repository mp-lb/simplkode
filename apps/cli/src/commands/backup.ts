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
import { create, extract } from "tar";
import { CliError } from "../CliError.ts";

const Manifest = Schema.Struct({
  version: Schema.Literal(1),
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

function database(path: string, sanitize = false) {
  const db = new DatabaseSync(path, { readOnly: !sanitize });
  try {
    if (sanitize) {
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
    const rows = db
      .prepare(
        `SELECT DISTINCT json_extract(payload_json, '$.nativeThreadRef.nativeId') AS id
      FROM projection_provider_threads WHERE driver = 'codex'`,
      )
      .all();
    return new Set(
      rows
        .map((row) => row.id)
        .filter(
          (id): id is string =>
            typeof id === "string" && /^[a-f0-9-]{36}$/.test(id),
        ),
    );
  } finally {
    db.close();
  }
}

// Hash paths and file contents in a deterministic order without buffering large databases.
function inventory(root: string, ids: Set<string>) {
  const hash = createHash("sha256");
  const buffer = Buffer.alloc(1024 * 1024);
  const found = new Set<string>();
  function visit(name: string) {
    const path = join(root, name);
    const info = lstatSync(path);
    if (info.isDirectory()) {
      hash.update(JSON.stringify([name, "directory"]));
      for (const child of readdirSync(path).sort()) visit(name + "/" + child);
      return;
    }
    if (!info.isFile()) throw new CliError("Unexpected file type.");
    if (name.startsWith("sessions/")) {
      const id = rollout.exec(name)?.[1];
      if (!id || !ids.has(id) || found.has(id))
        throw new CliError("Unexpected Codex transcript.");
      found.add(id);
    }
    hash.update(JSON.stringify([name, info.size]));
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

function snapshot(root: string, data: string, codex: string) {
  directory(join(root, "data"));
  directory(join(root, "sessions"));
  const source = join(data, "state.sqlite");
  if (!stat(source)?.isFile())
    throw new CliError(`Missing database at ${source}`);
  const path = join(root, "data", "state.sqlite");
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    db.prepare("VACUUM INTO ?").run(path);
  } finally {
    db.close();
  }
  const ids = database(path, true);
  const stage = lstatSync(root);
  let skipped = 0;
  function copy(base: string, target: string, name: string) {
    if (!validName(name)) {
      skipped++;
      return;
    }
    const from = join(base, name);
    const info = stat(from);
    if (!info) {
      skipped++;
      return;
    }
    const to = join(target, name);
    if (info.isDirectory()) {
      if (info.dev === stage.dev && info.ino === stage.ino)
        throw new CliError("Save the backup outside the source folders.");
      directory(to);
      for (const child of readdirSync(from))
        copy(base, target, name + "/" + child);
    } else if (info.isFile()) {
      copyFileSync(from, to);
    } else skipped++;
  }
  for (const folder of ["chats", "uploads"]) {
    if (stat(join(data, folder))) copy(data, join(root, "data"), folder);
  }
  // Only descend through Codex's dated rollout tree, never its credentials or indexes.
  function collect(name: string, depth: number) {
    const from = join(codex, name);
    if (!stat(from)?.isDirectory()) return;
    for (const child of readdirSync(from)) {
      const next = name + "/" + child;
      if (depth < 3) {
        if ((depth === 0 ? /^\d{4}$/ : /^\d{2}$/).test(child))
          collect(next, depth + 1);
      } else {
        const id = rollout.exec(next)?.[1];
        if (id && ids.has(id) && stat(join(codex, next))?.isFile()) {
          directory(dirname(join(root, next)));
          copyFileSync(join(codex, next), join(root, next));
        }
      }
    }
  }
  collect("sessions", 0);
  const result = inventory(root, ids);
  writeFileSync(
    join(root, "manifest.json"),
    JSON.stringify({ version: 1, data, codex, skipped, ...result }),
  );
  return { ...result, skipped };
}

function unpack(root: string, file: string, data: string, codex: string) {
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
  const manifest = Schema.decodeUnknownSync(Schema.fromJsonString(Manifest))(
    readFileSync(join(root, "manifest.json"), "utf8"),
  );
  if (manifest.data !== data || manifest.codex !== codex)
    throw new CliError(
      "This backup requires the original Simplkode and Codex folder paths.",
    );
  const ids = database(join(root, "data", "state.sqlite"));
  const result = inventory(root, ids);
  if (result.digest !== manifest.digest || result.missing !== manifest.missing)
    throw new CliError("Backup checksum mismatch.");
  return { ...result, skipped: manifest.skipped };
}

type BackupInput = {
  action: "create" | "restore";
  file: string;
  home?: string | undefined;
  dev: boolean;
  stateDir: string;
  dryRun: boolean;
  codexHome?: string;
};

export function backup(input: BackupInput) {
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* holdServerOwnershipLock(
          join(input.stateDir, "server-runtime.json"),
        );
        return yield* Effect.try({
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

function runOffline(input: BackupInput) {
  const data = resolve(
    input.home
      ? join(input.home, "data")
      : join(homedir(), "Documents", input.dev ? "simplkode dev" : "simplkode"),
  );
  const codex = resolve(
    input.codexHome ?? (process.env.CODEX_HOME || join(homedir(), ".codex")),
  );
  const file = resolve(input.file);
  const sessions = join(codex, "sessions");

  const creating = input.action === "create";
  if (creating) {
    if (input.dryRun) throw new CliError("--dry-run applies to restore only.");
    requireFresh(file);
    if (file.startsWith(data + sep) || file.startsWith(sessions + sep))
      throw new CliError("Save the backup outside the source folders.");
  } else requireFresh(data);
  const parent = dirname(creating ? file : data);
  if (!creating) directory(parent);
  // Keep the unsanitized snapshot off the destination drive.
  const root = mkdtempSync(
    join(creating ? tmpdir() : parent, ".simplkode-backup-"),
  );
  try {
    if (creating) {
      const report = snapshot(root, data, codex);
      const output = mkdtempSync(join(parent, ".simplkode-output-"));
      try {
        const archive = join(output, "backup.tar.gz");
        create(
          {
            cwd: root,
            file: archive,
            sync: true,
            gzip: true,
            strict: true,
            mode: 0o600,
          },
          ["manifest.json", "data", "sessions"],
        );
        linkSync(archive, file);
      } finally {
        rmSync(output, { recursive: true, force: true });
      }
      return report;
    }
    const report = unpack(root, file, data, codex);
    if (report.included) requireFresh(sessions);
    if (report.included && stat(codex) && !lstatSync(codex).isDirectory())
      throw new CliError("Expected a regular Codex home directory.");
    if (
      report.included &&
      stat(codex) &&
      lstatSync(root).dev !== lstatSync(codex).dev
    )
      throw new CliError("Restore requires both folders on one filesystem.");
    if (input.dryRun) return report;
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
    return report;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

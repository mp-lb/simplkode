import {
  createReadStream,
  createWriteStream,
  existsSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { posix, win32, join, basename } from "node:path";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { DatabaseSync } from "node:sqlite";
import { CliError } from "../CliError.ts";
import { portablePart } from "./backupZip.ts";

type Layout = { windows: boolean; data: string; home: string; codex: string };

export function pathMapper(source: Layout, target: Layout) {
  const from = source.windows ? win32 : posix;
  const to = target.windows ? win32 : posix;

  return (path: string) => {
    if (path === "~") return target.home;

    if (path.startsWith("~/") || path.startsWith("~\\")) {
      const parts = path.slice(2).split(/[\\/]/);
      if (!parts.every(portablePart))
        throw new CliError("Unsupported home-relative path.");
      return to.join(target.home, ...parts);
    }

    if (!from.isAbsolute(path))
      throw new CliError("Expected an absolute workspace path.");

    for (const key of ["data", "codex", "home"] as const) {
      const relative = from.relative(source[key], path);
      if (
        from.isAbsolute(relative) ||
        relative === ".." ||
        relative.startsWith(".." + from.sep)
      )
        continue;
      if (!relative) return target[key];
      const parts = relative.split(from.sep);
      if (!parts.every(portablePart))
        throw new CliError(`Unsupported workspace path: ${path}`);
      return to.join(target[key], ...parts);
    }

    throw new CliError(
      `Cannot relocate a workspace outside your home: ${path}`,
    );
  };
}

function* files(dir: string, depth: number): Generator<string> {
  if (!existsSync(dir)) return;

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (depth === 0 && entry.isFile()) yield path;
    else if (depth > 0 && entry.isDirectory()) yield* files(path, depth - 1);
  }
}

// Run only on the verified staging copy. Never replace strings in messages,
// tool arguments, code, or arbitrary files from the user's working directory.
export async function relocate(root: string, source: Layout, target: Layout) {
  if (
    source.data === target.data &&
    source.home === target.home &&
    source.codex === target.codex &&
    source.windows === target.windows
  )
    return;
  const map = pathMapper(source, target);
  const db = new DatabaseSync(join(root, "data", "state.sqlite"));

  try {
    db.function("relocate_path", (value) => {
      if (typeof value !== "string")
        throw new CliError("Invalid workspace path.");
      return map(value);
    });

    db.exec("BEGIN");

    for (const table of [
      "projection_threads",
      "projection_provider_sessions",
      "projection_checkpoint_scopes",
      "orchestration_events",
    ]) {
      const events =
        table === "orchestration_events"
          ? "event_type IN ('thread.created','thread.model-selection-updated','provider-session.attached','provider-session.updated','checkpoint-scope.created') AND"
          : "";

      db.exec(`UPDATE ${table} SET payload_json=json_set(payload_json,'$.cwd',relocate_path(json_extract(payload_json,'$.cwd')))
          WHERE ${events} json_type(payload_json,'$.cwd')='text'`);
    }

    db.exec(
      "UPDATE app_repos SET local_path=relocate_path(local_path) WHERE local_path IS NOT NULL; COMMIT;",
    );
  } finally {
    db.close();
  }

  for (const path of files(join(root, "data", "chats"), 2)) {
    if (basename(path) !== "chat.json") continue;
    const chat = JSON.parse(readFileSync(path, "utf8"));

    if (Array.isArray(chat.folders)) {
      chat.folders = chat.folders.map(map);
      writeFileSync(path, JSON.stringify(chat, null, 2) + "\n");
    }
  }

  for (const path of files(join(root, "sessions"), 3)) {
    const temp = path + ".moving";
    const input = createReadStream(path);
    const lines = createInterface({ input, crlfDelay: Infinity });

    async function* rewrite() {
      for await (const line of lines) {
        const row = JSON.parse(line);
        if (
          (row.type === "session_meta" || row.type === "turn_context") &&
          typeof row.payload?.cwd === "string"
        ) {
          row.payload.cwd = map(row.payload.cwd);
          yield JSON.stringify(row) + "\n";
        } else yield line + "\n";
      }
    }

    try {
      await pipeline(
        rewrite(),
        createWriteStream(temp, { flags: "wx", mode: 0o600 }),
      );
    } finally {
      lines.close();
      input.destroy();
    }

    renameSync(temp, path);
  }
}

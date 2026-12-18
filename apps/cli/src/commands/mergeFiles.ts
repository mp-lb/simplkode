import { createHash } from "node:crypto";
import {
  closeSync,
  linkSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  rmdirSync,
  unlinkSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { CliError } from "../CliError.ts";

const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });

function children(dir: string) {
  const info = stat(dir);
  if (!info) return [];
  if (!info.isDirectory())
    throw new CliError(`Expected a regular directory at ${dir}`);
  return readdirSync(dir).filter((name) => name.toLowerCase() !== ".secret");
}

function fingerprint(path: string) {
  const hash = createHash("sha256");
  const buffer = Buffer.alloc(1024 * 1024);
  const fd = openSync(path, "r");

  try {
    for (;;) {
      const size = readSync(fd, buffer);
      if (!size) break;
      hash.update(buffer.subarray(0, size));
    }
  } finally {
    closeSync(fd);
  }

  return hash.digest("hex");
}

// Discover by native ID, even if another Codex install used a different date.
function rollouts(base: string) {
  const found = new Map<string, string[]>();

  function walk(dir: string, depth: number) {
    for (const name of children(dir)) {
      const path = join(dir, name);
      if (depth < 3 && (depth === 0 ? /^\d{4}$/ : /^\d{2}$/).test(name))
        walk(path, depth + 1);
      const id = /^rollout-.*-([a-f0-9-]{36})\.jsonl$/.exec(name)?.[1];
      if (id) found.set(id, [...(found.get(id) ?? []), path]);
    }
  }

  walk(base, 0);
  return found;
}

export function planFiles(
  root: string,
  data: string,
  codex: string,
  added: Set<string>,
  shared: Set<string>,
  conflicts: Set<string>,
  owners: Map<string, string>,
) {
  const directories = new Set<string>();
  const copies = new Map<string, string>();

  function include(id: string, src: string, dst: string) {
    if (conflicts.has(id) || (!added.has(id) && !shared.has(id))) return;
    const incoming = lstatSync(src);
    const local = stat(dst);

    if (incoming.isDirectory()) {
      if (local && !local.isDirectory())
        throw new CliError(`Directory conflict at ${dst}`);

      if (!local && shared.has(id)) {
        conflicts.add(id);
        return;
      }

      if (!local) directories.add(dst);
      const names = new Set(children(src));

      if (
        children(dst).some(
          (child) =>
            !names.has(child) && !stat(join(dst, child))?.isSymbolicLink(),
        )
      ) {
        if (added.has(id))
          throw new CliError(
            `Unexpected files in existing chat folder for ${id}`,
          );
        conflicts.add(id);
        return;
      }

      for (const child of names)
        include(id, join(src, child), join(dst, child));
      return;
    }

    if (
      local?.isFile() &&
      incoming.size === local.size &&
      fingerprint(src) === fingerprint(dst)
    )
      return;

    if (shared.has(id)) {
      conflicts.add(id);
      return;
    }

    if (local) throw new CliError(`File conflict for ${id} at ${dst}`);
    copies.set(dst, src);
  }

  const chats = join(root, "data", "chats");
  const localChats = join(data, "chats");
  const providers = children(localChats);

  for (const provider of children(chats)) {
    for (const id of children(join(chats, provider))) {
      if (!added.has(id) && !shared.has(id)) continue;

      for (const other of providers) {
        const dir = join(localChats, other);

        if (!lstatSync(dir).isDirectory()) {
          if (other === provider)
            throw new CliError(`Unexpected chat path: ${dir}`);
          continue;
        }

        if (other !== provider && stat(join(dir, id)))
          throw new CliError(`Conflicting chat folders for ${id}`);
      }

      include(id, join(chats, provider, id), join(localChats, provider, id));
    }
  }

  const uploads = join(root, "data", "uploads");
  const targetUploads = join(data, "uploads");
  if (stat(targetUploads) && !lstatSync(targetUploads).isDirectory())
    throw new CliError("Invalid uploads directory.");

  for (const name of children(uploads)) {
    const id = name.match(/^([a-f0-9-]{36})-/i)?.[1];
    if (id) include(id, join(uploads, name), join(data, "uploads", name));
  }

  const sessions = join(codex, "sessions");
  const incoming = rollouts(join(root, "sessions"));

  if (incoming.size) {
    if (stat(codex) && !lstatSync(codex).isDirectory())
      throw new CliError("Invalid Codex home.");
    const existing = rollouts(sessions);
    const archived = rollouts(join(codex, "archived_sessions"));

    for (const [native, paths] of incoming) {
      const owner = owners.get(native);
      const src = paths[0];
      if (!owner || !src || (!shared.has(owner) && !added.has(owner))) continue;

      const matches = [
        ...(existing.get(native) ?? []),
        ...(archived.get(native) ?? []),
      ];

      if (matches.length > 1 || archived.has(native)) {
        if (shared.has(owner)) {
          conflicts.add(owner);
          continue;
        }

        throw new CliError(`Codex transcript conflict for ${owner}`);
      }

      include(owner, src, matches[0] ?? join(codex, src.slice(root.length)));
    }
  }

  // Link only new files. If the process exits before COMMIT, identical
  // orphaned files can be reused on the next attempt without overwriting.
  const created: string[] = [];
  const linked: string[] = [];

  function ensure(dir: string, write: boolean) {
    const info = stat(dir);

    if (info) {
      if (!info.isDirectory() || info.dev !== lstatSync(root).dev)
        throw new CliError(
          `Merge needs regular folders on the same filesystem: ${dir}`,
        );
      return;
    }

    ensure(dirname(dir), write);

    if (write) {
      mkdirSync(dir, { mode: 0o700 });
      created.push(dir);
    }
  }

  for (const dest of copies.keys()) directories.add(dirname(dest));
  for (const dir of directories) ensure(dir, false);
  return {
    install() {
      for (const dir of directories) ensure(dir, true);

      for (const [dst, src] of copies) {
        linkSync(src, dst);
        linked.push(dst);
      }
    },
    rollback() {
      for (const dst of linked.reverse()) {
        const local = stat(dst);
        const src = stat(copies.get(dst)!);
        if (local && src && local.ino === src.ino && local.dev === src.dev)
          unlinkSync(dst);
      }

      for (const dir of created.reverse())
        if (children(dir).length === 0) rmdirSync(dir);
    },
  };
}

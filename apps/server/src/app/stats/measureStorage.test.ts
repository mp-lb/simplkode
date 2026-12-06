// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { measureStorage } from "./measureStorage.ts";

let root: string;

const write = async (path: string, bytes: number) => {
  await NodeFS.mkdir(NodePath.dirname(path), { recursive: true });
  await NodeFS.writeFile(path, Buffer.alloc(bytes));
};

beforeEach(async () => {
  root = await NodeFS.mkdtemp(NodePath.join(NodeOS.tmpdir(), "storage-"));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await NodeFS.rm(root, { recursive: true, force: true });
});

describe("measureStorage", () => {
  it("adds the data folder, worktrees aside, to Claude's files for its chats", async () => {
    const dataDir = NodePath.join(root, "data");
    const chatsDir = NodePath.join(dataDir, "chats");
    const configDir = NodePath.join(root, "claude");
    vi.stubEnv("CLAUDE_CONFIG_DIR", configDir);

    await write(NodePath.join(dataDir, "state.sqlite"), 100);
    await write(NodePath.join(chatsDir, "claude", "s1", "chat.json"), 10);
    await write(NodePath.join(dataDir, "worktrees", "repo", "big"), 5000);
    // The chat folder links to Claude's transcript; the link isn't followed.
    await NodeFS.symlink(
      NodePath.join(configDir, "elsewhere"),
      NodePath.join(chatsDir, "claude", "s1", "claude.jsonl"),
    );
    const work = NodePath.join(chatsDir, "claude", "s1", "work");
    const project = work.replace(/[^a-zA-Z0-9]/g, "-");
    await write(
      NodePath.join(configDir, "projects", project, "s1.jsonl"),
      1000,
    );
    await write(
      NodePath.join(configDir, "projects", "-other-project", "x.jsonl"),
      7,
    );
    await write(NodePath.join(configDir, "file-history", "s1", "a"), 20);
    await write(NodePath.join(configDir, "file-history", "s2", "a"), 9);

    const bytes = await measureStorage({
      dataDir,
      chatsDir,
      worktreesFolder: NodePath.join(dataDir, "worktrees"),
    });

    expect(bytes).toBe(100 + 10 + 1000 + 20);
  });

  it("counts a missing data folder as nothing", async () => {
    vi.stubEnv("CLAUDE_CONFIG_DIR", NodePath.join(root, "none"));
    expect(
      await measureStorage({
        dataDir: NodePath.join(root, "missing"),
        chatsDir: NodePath.join(root, "missing", "chats"),
        worktreesFolder: NodePath.join(root, "missing", "worktrees"),
      }),
    ).toBe(0);
  });
});

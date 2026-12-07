// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import type { ProviderId, SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vite-plus/test";

import { resolveAttachmentRelativePath } from "../attachmentPaths.ts";
import { createChatFolder } from "./createChatFolder.ts";
import { findChatFolder } from "./findChatFolder.ts";

const sessionId = "0f3c9a1e-2b4d-4e6f-8a1b-3c5d7e9f1a2b" as SessionId;

const makeDataDir = () =>
  NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "simplkode-chats-"));

const create = (chatsDir: string, provider: string) =>
  Effect.runPromise(
    createChatFolder({
      chatsDir,
      provider: provider as ProviderId,
      sessionId,
      createdAt: "2026-11-30T09:00:00.000Z",
    }).pipe(Effect.provide(NodeServices.layer)),
  );

describe("chat folders", () => {
  it("lays a chat out under its provider and session id", async () => {
    const chatsDir = NodePath.join(makeDataDir(), "chats");
    const work = await create(chatsDir, "claude");
    const folder = NodePath.join(chatsDir, "claude", sessionId);

    expect(work).toBe(NodePath.join(folder, "work"));
    expect(NodeFS.statSync(work).isDirectory()).toBe(true);
    expect(
      NodeFS.statSync(NodePath.join(folder, "attachments")).isDirectory(),
    ).toBe(true);
    expect(
      JSON.parse(
        NodeFS.readFileSync(NodePath.join(folder, "chat.json"), "utf8"),
      ),
    ).toEqual({
      version: 2,
      id: sessionId,
      provider: "claude",
      createdAt: "2026-11-30T09:00:00.000Z",
      folders: [],
    });
    expect(NodeFS.readlinkSync(NodePath.join(folder, "claude.jsonl"))).toMatch(
      new RegExp(
        `/projects/[^/]*-chats-claude-${sessionId}-work/${sessionId}\\.jsonl$`,
      ),
    );
    expect(findChatFolder(chatsDir, sessionId)).toBe(folder);
    expect(findChatFolder(chatsDir, "missing")).toBeNull();
  });

  it("links Claude's transcript only for Claude chats", async () => {
    const chatsDir = NodePath.join(makeDataDir(), "chats");
    await create(chatsDir, "opencode");

    expect(
      NodeFS.existsSync(
        NodePath.join(chatsDir, "opencode", sessionId, "claude.jsonl"),
      ),
    ).toBe(false);
  });

  it("stores a sent attachment in its chat's folder, and uploads beside the chats", async () => {
    const dataDir = makeDataDir();
    const uploads = NodePath.join(dataDir, "uploads");
    await create(NodePath.join(dataDir, "chats"), "claude");
    const sent = `${sessionId}-00000000-0000-4000-8000-000000000001.png`;
    const pending = "pending-00000000-0000-4000-8000-000000000002.png";
    const elsewhere =
      "1b2c3d4e-0000-4000-8000-000000000000-00000000-0000-4000-8000-000000000003.png";

    expect(
      resolveAttachmentRelativePath({
        attachmentsDir: uploads,
        relativePath: sent,
      }),
    ).toBe(
      NodePath.join(dataDir, "chats", "claude", sessionId, "attachments", sent),
    );
    expect(
      resolveAttachmentRelativePath({
        attachmentsDir: uploads,
        relativePath: pending,
      }),
    ).toBe(NodePath.join(uploads, pending));
    // A session without a folder, such as a delegated subagent's, keeps them with the uploads.
    expect(
      resolveAttachmentRelativePath({
        attachmentsDir: uploads,
        relativePath: elsewhere,
      }),
    ).toBe(NodePath.join(uploads, elsewhere));
  });
});

// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import type { ProviderId, SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vite-plus/test";

import { createChatFolder } from "./createChatFolder.ts";
import { readChatFolders } from "./readChatFolders.ts";

const sessionId = "6a1d3f2e-9b8c-4d7e-a6f5-0e1d2c3b4a59" as SessionId;

const makeChatsDir = () =>
  NodePath.join(
    NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "simplcode-chats-")),
    "chats",
  );

const create = (chatsDir: string, folders?: ReadonlyArray<string>) =>
  Effect.runPromise(
    createChatFolder({
      chatsDir,
      provider: "opencode" as ProviderId,
      sessionId,
      createdAt: "2026-12-04T09:00:00.000Z",
      folders,
    }).pipe(Effect.provide(NodeServices.layer)),
  );

describe("readChatFolders", () => {
  it("reads the folders a chat was started with", async () => {
    const work = await create(makeChatsDir(), ["/repos/one", "/repos/two"]);
    expect(readChatFolders(work)).toEqual(["/repos/one", "/repos/two"]);
  });

  it("is empty for a chat started without folders", async () => {
    expect(readChatFolders(await create(makeChatsDir()))).toEqual([]);
  });

  it("is empty for a folder that isn't a chat's working folder", async () => {
    const work = await create(makeChatsDir(), ["/repos/one"]);
    expect(readChatFolders(NodePath.dirname(work))).toEqual([]);
    expect(readChatFolders(NodePath.join(work, "nested", "work"))).toEqual([]);
  });

  it("is empty for a chat.json written before folders, and skips relative paths", async () => {
    const work = await create(makeChatsDir());
    const chatFile = NodePath.join(NodePath.dirname(work), "chat.json");
    NodeFS.writeFileSync(
      chatFile,
      JSON.stringify({ version: 1, id: sessionId }),
    );
    expect(readChatFolders(work)).toEqual([]);
    NodeFS.writeFileSync(
      chatFile,
      JSON.stringify({ folders: ["relative", "/abs"] }),
    );
    expect(readChatFolders(work)).toEqual(["/abs"]);
  });
});

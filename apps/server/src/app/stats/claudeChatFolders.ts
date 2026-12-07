// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs/promises";
import * as NodePath from "node:path";

/**
 * What Claude keeps for simplkode's chats, in its config folder: each
 * chat's project folder (its transcripts, named after the chat's working
 * folder, so under the chats folder) and its file checkpoints (named by
 * session id). Only folders that exist are given.
 */
export async function claudeChatFolders(input: {
  readonly chatsDir: string;
  readonly configDir: string;
}): Promise<Array<string>> {
  const prefix = NodePath.join(input.chatsDir, "claude").replace(
    /[^a-zA-Z0-9]/g,
    "-",
  );
  const list = async (folder: string) => {
    try {
      return await NodeFS.readdir(folder);
    } catch {
      return [];
    }
  };
  const projectsDir = NodePath.join(input.configDir, "projects");
  const projects = (await list(projectsDir))
    .filter((name) => name.startsWith(`${prefix}-`))
    .map((name) => NodePath.join(projectsDir, name));
  const sessionIds = new Set(
    await list(NodePath.join(input.chatsDir, "claude")),
  );
  const historyDir = NodePath.join(input.configDir, "file-history");
  const checkpoints = (await list(historyDir))
    .filter((name) => sessionIds.has(name))
    .map((name) => NodePath.join(historyDir, name));
  return [...projects, ...checkpoints];
}

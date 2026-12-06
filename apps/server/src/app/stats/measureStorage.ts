// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { claudeChatFolders } from "./claudeChatFolders.ts";
import { folderSize } from "./folderSize.ts";

/**
 * The disk space chats take: Simplcode's data folder (the database, chat
 * folders and uploads; its worktrees, which are the user's code, aside) and
 * what Claude keeps for those chats. Null when the data folder can't be
 * measured at all.
 */
export async function measureStorage(input: {
  readonly dataDir: string;
  readonly chatsDir: string;
  readonly worktreesFolder: string;
}): Promise<number | null> {
  try {
    const configDir =
      process.env.CLAUDE_CONFIG_DIR?.trim() ||
      NodePath.join(NodeOS.homedir(), ".claude");
    const own = await folderSize(
      NodePath.resolve(input.dataDir),
      new Set([NodePath.resolve(input.worktreesFolder)]),
    );
    const claude = await claudeChatFolders({
      chatsDir: input.chatsDir,
      configDir,
    });
    const sizes = await Promise.all(claude.map((folder) => folderSize(folder)));
    return sizes.reduce((sum, size) => sum + size, own);
  } catch {
    return null;
  }
}

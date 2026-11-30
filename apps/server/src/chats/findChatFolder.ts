// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

/**
 * The folder of the chat with this session id, `chats/<provider>/<id>`, or
 * null when it has none (such as a delegated subagent's session).
 */
export function findChatFolder(
  chatsDir: string,
  sessionId: string,
): string | null {
  let providers: string[];
  try {
    providers = NodeFS.readdirSync(chatsDir);
  } catch {
    return null;
  }
  for (const provider of providers) {
    const folder = NodePath.join(chatsDir, provider, sessionId);
    if (NodeFS.existsSync(folder)) return folder;
  }
  return null;
}

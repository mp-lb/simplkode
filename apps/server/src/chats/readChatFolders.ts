// @effect-diagnostics nodeBuiltinImport:off
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const ChatFolders = Schema.Struct({
  folders: Schema.optional(Schema.Array(Schema.String)),
});
const decode = Schema.decodeUnknownOption(Schema.fromJsonString(ChatFolders));

/**
 * The folders a chat works in besides its own (its repos), from the
 * `chat.json` beside its working folder `work`. Empty for a folder that
 * isn't a chat's `work/`, and for chats started without folders. Delegated
 * subagents run in their parent's folder, so they get the parent's.
 */
export function readChatFolders(work: string): ReadonlyArray<string> {
  if (NodePath.basename(work) !== "work") return [];
  let text: string;
  try {
    text = NodeFS.readFileSync(
      NodePath.join(NodePath.dirname(work), "chat.json"),
      "utf8",
    );
  } catch {
    return [];
  }
  return Option.match(decode(text), {
    onNone: () => [],
    onSome: (chat) =>
      (chat.folders ?? []).filter((folder) => NodePath.isAbsolute(folder)),
  });
}

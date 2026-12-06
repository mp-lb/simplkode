import type { SessionId } from "@mp-lb/simplcode-sessions"
import type { PaletteItem } from "../palette/PaletteItem"
import type { ShortcutBinding } from "../shortcuts/shortcuts"
import type { GitScope } from "./GitScope"

const item = (
  id: string,
  title: string,
  run: () => void,
  binding: ShortcutBinding | null
): PaletteItem => ({
  id,
  title,
  keywords: [],
  source: "command",
  subtitle: null,
  binding,
  run,
})

/**
 * The palette's two ways into the git dialog: the open chat's repos (when
 * it has some), or every repo. The first carries the git shortcut's keys,
 * as it's the one the shortcut opens.
 */
export function gitPaletteItems({
  chat,
  open,
  binding,
}: {
  /** The open chat and how many repos it has, when it has some. */
  chat: { sessionId: SessionId; repoCount: number } | null
  open: (scope: GitScope) => void
  /** The git shortcut's keys, or null when the scheme has none. */
  binding: ShortcutBinding | null
}): ReadonlyArray<PaletteItem> {
  return [
    ...(chat
      ? [
          item(
            "git-chat",
            `Git: ${chat.repoCount} ${chat.repoCount === 1 ? "repo" : "repos"}`,
            () => open({ _tag: "chat", sessionId: chat.sessionId }),
            binding
          ),
        ]
      : []),
    item(
      "git-all",
      "Git: all repos",
      () => open({ _tag: "all" }),
      chat ? null : binding
    ),
  ]
}

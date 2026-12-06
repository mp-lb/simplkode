import type { SessionId } from "@mp-lb/simplcode-sessions"
import { GitBranch, GitCommitHorizontal, RefreshCw } from "lucide-react"
import type { PaletteItem } from "../palette/PaletteItem"
import type { GitWorkflow } from "./GitWorkflow"

const item = (
  id: string,
  title: string,
  Icon: PaletteItem["Icon"],
  keywords: ReadonlyArray<string>,
  run: () => void
): PaletteItem => ({
  id,
  title,
  keywords,
  Icon,
  source: "command",
  group: "Git",
  subtitle: null,
  binding: null,
  run,
})

/**
 * The palette's git commands: status and sync for the open chat's repos
 * (when it has some) or every repo, and commit for the open chat's repos.
 */
export function gitPaletteItems({
  chat,
  start,
}: {
  /** The open chat, when it has repos. */
  chat: SessionId | null
  start: (workflow: GitWorkflow) => void
}): ReadonlyArray<PaletteItem> {
  const all = { _tag: "all" } as const

  const chatItems = chat
    ? [
        item(
          "git-status-chat",
          "Git status: this chat",
          GitBranch,
          ["git", "changes"],
          () =>
            start({
              action: "status",
              scope: { _tag: "chat", sessionId: chat },
            })
        ),
        item(
          "git-sync-chat",
          "Git sync: this chat",
          RefreshCw,
          ["git", "push", "pull"],
          () =>
            start({ action: "sync", scope: { _tag: "chat", sessionId: chat } })
        ),
        item(
          "git-commit-chat",
          "Git commit: this chat",
          GitCommitHorizontal,
          ["git", "changes", "save"],
          () =>
            start({
              action: "commit",
              scope: { _tag: "chat", sessionId: chat },
            })
        ),
      ]
    : []

  return [
    ...chatItems,
    item(
      "git-status-all",
      "Git status: all repos",
      GitBranch,
      ["git", "changes"],
      () => start({ action: "status", scope: all })
    ),
    item(
      "git-sync-all",
      "Git sync: all repos",
      RefreshCw,
      ["git", "push", "pull"],
      () => start({ action: "sync", scope: all })
    ),
  ]
}

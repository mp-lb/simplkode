import type { SessionId } from "@mp-lb/simplcode-sessions"
import { GitBranch } from "lucide-react"
import type { PaletteItem } from "../palette/PaletteItem"
import type { GitScope } from "./GitScope"

const item = (id: string, title: string, run: () => void): PaletteItem => ({
  id,
  title,
  keywords: [],
  Icon: GitBranch,
  source: "command",
  group: "Git",
  subtitle: null,
  binding: null,
  run,
})

/** The palette's two ways into the git dialog: the open chat's repos (when it has some), or every repo. */
export function gitPaletteItems({
  chat,
  open,
}: {
  /** The open chat and how many repos it has, when it has some. */
  chat: { sessionId: SessionId; repoCount: number } | null
  open: (scope: GitScope) => void
}): ReadonlyArray<PaletteItem> {
  return [
    ...(chat
      ? [
          item(
            "git-chat",
            `Git: ${chat.repoCount} ${chat.repoCount === 1 ? "repo" : "repos"}`,
            () => open({ _tag: "chat", sessionId: chat.sessionId })
          ),
        ]
      : []),
    item("git-all", "Git: all repos", () => open({ _tag: "all" })),
  ]
}

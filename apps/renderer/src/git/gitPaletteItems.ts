import type { SessionId } from "@mp-lb/simplcode-sessions"
import { GitBranch } from "lucide-react"
import type { PaletteItem } from "../palette/PaletteItem"
import type { GitScope } from "./GitScope"

const item = (id: string, title: string, run: () => void): PaletteItem => ({
  id,
  title,
  keywords: ["status", "sync", "commit", "push", "pull", "changes"],
  Icon: GitBranch,
  source: "command",
  group: "Git",
  subtitle: null,
  binding: null,
  run,
})

/** The palette's ways into the git dialog: the open chat's repos (when it has some), or every repo. */
export function gitPaletteItems({
  chat,
  open,
}: {
  /** The open chat, when it has repos. */
  chat: SessionId | null
  open: (scope: GitScope) => void
}): ReadonlyArray<PaletteItem> {
  return [
    ...(chat
      ? [
          item("git-chat", "Git: this chat", () =>
            open({ _tag: "chat", sessionId: chat })
          ),
        ]
      : []),
    item("git-all", "Git: all repos", () => open({ _tag: "all" })),
  ]
}

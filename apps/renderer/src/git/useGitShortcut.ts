import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useShortcut } from "../shortcuts/useShortcut"
import type { GitScope } from "./GitScope"

/** Opens the git dialog on its shortcut: the open chat's repos when it has some, or every repo. */
export function useGitShortcut({
  chat,
  enabled,
  open,
}: {
  /** The open chat, when it has repos. */
  chat: SessionId | null
  enabled: boolean
  open: (scope: GitScope) => void
}) {
  useShortcut(
    "openGit",
    () => open(chat ? { _tag: "chat", sessionId: chat } : { _tag: "all" }),
    { enabled }
  )
}

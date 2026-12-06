import { GitBranch, Zap } from "lucide-react"
import { ToggleIntegrationCard } from "./ToggleIntegrationCard"

/** Optional non-agent integrations as cards, in the same grid as agents. */
export function OptionalIntegrations() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
      <li className="grid">
        <ToggleIntegrationCard
          id="git"
          Icon={GitBranch}
          title="Git"
          description="Status, sync and commit from the command palette, and worktrees for new chats."
        />
      </li>
      <li className="grid">
        <ToggleIntegrationCard
          id="zapper"
          Icon={Zap}
          title="Zapper"
          description="Manage Zapper services, links, and tasks in chats whose repos have a zap.yaml."
        />
      </li>
    </ul>
  )
}

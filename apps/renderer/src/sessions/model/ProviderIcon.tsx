import { Bot, Sparkles, Waypoints } from "lucide-react"
import { AntigravityIcon } from "./icons/AntigravityIcon"
import { ClaudeIcon } from "./icons/ClaudeIcon"
import { OpenCodeIcon } from "./icons/OpenCodeIcon"

/**
 * A provider's logo, for agents and quick chat providers alike, or a
 * generic icon for providers without one.
 */
export function ProviderIcon({
  providerId,
  className,
}: {
  providerId: string | null
  className?: string
}) {
  if (providerId === "claude" || providerId === "anthropic")
    return <ClaudeIcon className={className} />

  if (providerId === "antigravity")
    return <AntigravityIcon className={className} />

  if (providerId === "opencode") return <OpenCodeIcon className={className} />

  if (providerId === "openai") return <Sparkles className={className} />

  if (providerId === "openrouter") return <Waypoints className={className} />

  return <Bot className={className} />
}

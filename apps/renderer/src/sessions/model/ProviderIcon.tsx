import { Bot } from "lucide-react"
import { AntigravityIcon } from "./icons/AntigravityIcon"
import { ClaudeIcon } from "./icons/ClaudeIcon"

/** A provider's logo, or a generic bot for providers without one. */
export function ProviderIcon({
  providerId,
  className,
}: {
  providerId: string | null
  className?: string
}) {
  if (providerId === "claude") return <ClaudeIcon className={className} />

  if (providerId === "antigravity")
    return <AntigravityIcon className={className} />

  return <Bot className={className} />
}

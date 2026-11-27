import type { ProviderDriverKind } from "@mp-lb/simplcode-contracts"
import { Bot } from "lucide-react"
import { ClaudeAI, OpenAI } from "~/components/Icons"

/** The agent's logo: Claude, Codex (OpenAI), or a generic bot. */
export function ProviderIcon({
  driverKind,
  className,
}: {
  driverKind: ProviderDriverKind | null
  className?: string
}) {
  if (driverKind === "claudeAgent") return <ClaudeAI className={className} />

  if (driverKind === "codex") return <OpenAI className={className} />

  return <Bot className={className} />
}

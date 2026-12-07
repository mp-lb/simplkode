import { useState } from "react"
import { Button } from "@/components/ui/button"
import { IntegrationList } from "../../integrations/IntegrationList"
import { useIntegrations } from "../../integrations/useIntegrations"

/**
 * Quick chats need the user's own API key, which most people don't have
 * or need, so they're opt-in: a quiet link that shows the quick chat
 * providers. Already open if a key is saved.
 */
export function QuickChatsOptIn() {
  const hasKey = useIntegrations().some(
    (integration) => integration.kind === "quick_chat" && integration.ready
  )

  const [shown, setShown] = useState(false)

  if (!shown && !hasKey)
    return (
      <Button
        variant="link"
        className="h-auto self-start p-0 text-muted-foreground"
        onClick={() => setShown(true)}
      >
        Have an OpenAI, Anthropic or OpenRouter API key? Use it for quick chats
      </Button>
    )

  return (
    <section
      aria-labelledby="onboarding-quick-chats"
      className="flex flex-col gap-3 border-t pt-4"
    >
      <div className="flex flex-col gap-1">
        <h3 id="onboarding-quick-chats" className="font-medium">
          Quick chats (optional)
        </h3>
        <p className="text-muted-foreground">
          Ask a model a question without an agent, with your own API key.
        </p>
      </div>
      <IntegrationList kind="quick_chat" />
    </section>
  )
}

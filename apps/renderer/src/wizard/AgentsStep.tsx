import { IntegrationList } from "../integrations/IntegrationList"
import { useIntegrations } from "../integrations/useIntegrations"

/** Sets up the coding agents, with the integration center's own cards. */
export function AgentsStep() {
  const integrations = useIntegrations()
  const ready = integrations.filter((integration) => integration.ready)

  return (
    <div className="flex flex-col gap-6">
      <IntegrationList />
      {/* Until the list arrives, it's too soon to say. */}
      {integrations.length > 0 ? (
        <p className="text-muted-foreground">
          {ready.length === 0
            ? "No agents ready yet. You need at least one to start chats."
            : `Ready: ${ready.map((integration) => integration.name).join(", ")}.`}
        </p>
      ) : null}
    </div>
  )
}

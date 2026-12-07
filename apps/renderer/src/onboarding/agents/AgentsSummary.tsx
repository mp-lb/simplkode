import { useIntegrations } from "../../integrations/useIntegrations"

/** The agents that are ready, or that none are yet. */
export function AgentsSummary() {
  const ready = useIntegrations()
    .filter((integration) => integration.kind === "agent" && integration.ready)
    .map((integration) => integration.name)

  return ready.length > 0 ? `Ready: ${ready.join(", ")}` : "No agent ready yet"
}

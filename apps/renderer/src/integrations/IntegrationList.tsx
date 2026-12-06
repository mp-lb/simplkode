import type { Integration } from "@mp-lb/simplcode-app"
import { Spinner } from "@/components/Spinner"
import { IntegrationCard } from "./IntegrationCard"
import { useIntegrations } from "./useIntegrations"

/**
 * Every integration of one kind (coding agents, or quick chat providers)
 * as a card, in a grid. The integration center and the setup wizard share it.
 */
export function IntegrationList({
  kind = "agent",
}: {
  kind?: Integration["kind"]
}) {
  const all = useIntegrations()
  const integrations = all.filter((integration) => integration.kind === kind)

  if (all.length === 0)
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner label="Loading integrations" className="size-4" />
        Checking what's installed…
      </div>
    )

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
      {integrations.map((integration) => (
        <li key={integration.id} className="grid">
          <IntegrationCard integration={integration} />
        </li>
      ))}
    </ul>
  )
}

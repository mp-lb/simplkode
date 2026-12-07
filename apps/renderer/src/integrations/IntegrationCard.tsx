import type { Integration } from "@mp-lb/simplkode-app"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ProviderIcon } from "../sessions/model/ProviderIcon"
import { IntegrationRunPanel } from "./IntegrationRunPanel"
import { IntegrationStatusBadge } from "./IntegrationStatusBadge"
import { useIntegrationRun } from "./useIntegrationRun"

/**
 * One integration as a card: what it is, how it stands, and its next steps
 * as buttons (the first is the one to take). A running or finished action
 * shows below.
 */
export function IntegrationCard({ integration }: { integration: Integration }) {
  const { run, start, stop, answer, dismiss } = useIntegrationRun(
    integration.id
  )

  const running = run?.status === "running"

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <ProviderIcon providerId={integration.id} className="size-4" />
          <CardTitle className="min-w-0 flex-1 truncate">
            {integration.name}
          </CardTitle>
          <IntegrationStatusBadge integration={integration} />
        </div>
        <CardDescription>{integration.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
        {integration.version ? <p>Version {integration.version}</p> : null}
        {integration.message && !integration.ready ? (
          <p>{integration.message}</p>
        ) : null}
        {run ? (
          <IntegrationRunPanel
            run={run}
            onAnswer={(value) => void answer(value)}
            onStop={stop}
            onDismiss={dismiss}
          />
        ) : null}
      </CardContent>
      {integration.offers.length > 0 ? (
        <CardFooter className="flex-wrap gap-1">
          {integration.offers.map((offer, index) => (
            <Button
              key={offer.action}
              size="xs"
              variant={
                index === 0 && !integration.ready ? "default" : "outline"
              }
              disabled={running}
              onClick={() => start(offer)}
            >
              {offer.label}
            </Button>
          ))}
        </CardFooter>
      ) : null}
    </Card>
  )
}

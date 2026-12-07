import type { Integration } from "@mp-lb/simplkode-app"
import { Badge } from "@/components/ui/badge"
import { integrationStatus } from "./integrationStatus"

/** How an integration stands, as a badge. */
export function IntegrationStatusBadge({
  integration,
}: {
  integration: Integration
}) {
  const status = integrationStatus(integration)

  return (
    <Badge variant={status.good ? "default" : "outline"}>{status.text}</Badge>
  )
}

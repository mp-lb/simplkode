import { IntegrationList } from "../../integrations/IntegrationList"
import { useIntegrations } from "../../integrations/useIntegrations"
import { StepActions } from "../StepActions"
import { QuickChatsOptIn } from "./QuickChatsOptIn"

/**
 * Sets up the coding agents with the integration center's own cards. It
 * goes on once one is ready, and quick chat keys stay tucked away.
 */
export function AgentsStep({ onDone }: { onDone: () => void }) {
  const integrations = useIntegrations()

  const ready = integrations.filter(
    (integration) => integration.kind === "agent" && integration.ready
  )

  return (
    <div className="flex flex-col gap-4">
      <IntegrationList />
      <StepActions
        canContinue={ready.length > 0}
        onContinue={onDone}
        {...(ready.length > 0 ? {} : { onSkip: onDone })}
      />
      <QuickChatsOptIn />
    </div>
  )
}

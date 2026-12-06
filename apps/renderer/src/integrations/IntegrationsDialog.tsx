import { useAtom } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { IntegrationList } from "./IntegrationList"
import { OptionalIntegrations } from "./OptionalIntegrations"
import { QuickChatProviders } from "./QuickChatProviders"

/**
 * The integration center: installs, signs in to and tests coding agents, and
 * lets the user turn optional integrations on or off.
 */
export function IntegrationsDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)

  return (
    <Dialog
      open={open === "integrations"}
      onOpenChange={(next) => setOpen(next ? "integrations" : null)}
    >
      <DialogContent size="full">
        <DialogHeader>
          <DialogTitle>Integrations</DialogTitle>
          <DialogDescription>
            Install and sign in to coding agents, add API keys for quick
            chats, and turn on optional integrations. Steps that need you open
            a terminal or your browser.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-6">
          <section
            aria-labelledby="integrations-agents-heading"
            className="flex flex-col gap-3"
          >
            <h3
              id="integrations-agents-heading"
              className="text-xs font-medium text-muted-foreground"
            >
              Agents
            </h3>
            <IntegrationList />
          </section>
          <section
            aria-labelledby="integrations-quick-chats-heading"
            className="flex flex-col gap-3"
          >
            <h3
              id="integrations-quick-chats-heading"
              className="text-xs font-medium text-muted-foreground"
            >
              Quick chats
            </h3>
            <QuickChatProviders />
          </section>
          <section
            aria-labelledby="integrations-other-heading"
            className="flex flex-col gap-3"
          >
            <h3
              id="integrations-other-heading"
              className="text-xs font-medium text-muted-foreground"
            >
              Other integrations
            </h3>
            <OptionalIntegrations />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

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

/**
 * The integration center: installs, signs in to and tests what Simplcode
 * works with. For now, the coding agents it runs.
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
            Install and sign in to the coding agents Simplcode runs. Steps that
            need you open a terminal or your browser.
          </DialogDescription>
        </DialogHeader>
        <IntegrationList />
      </DialogContent>
    </Dialog>
  )
}

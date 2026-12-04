import { useAtom } from "jotai"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { SessionInfoContent } from "./SessionInfoContent"
import { sessionInfoAtom } from "./sessionInfoAtom"

/** Modal showing timestamps, provider UUIDs, permanent settings, and debug objects for a session. */
export function SessionInfoDialog() {
  const [id, setId] = useAtom(sessionInfoAtom)

  return (
    <Dialog
      open={id !== null}
      onOpenChange={(open) => (!open ? setId(null) : null)}
    >
      <DialogContent size="md">
        {id !== null ? <SessionInfoContent id={id} /> : null}
      </DialogContent>
    </Dialog>
  )
}

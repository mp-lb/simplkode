import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { useRewind } from "./useRewind"

/**
 * Asks before "Edit from here" rewinds the chat, as T3 Code's revert
 * confirmation does. simplkode never restores files, so it offers only
 * T3's "Revert and keep changes".
 */
export function RewindDialog({
  rewind,
}: {
  rewind: ReturnType<typeof useRewind>
}) {
  return (
    <Dialog
      open={rewind.pending !== null}
      onOpenChange={(open) => {
        if (!open) rewind.cancel()
      }}
    >
      <DialogContent size="sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void rewind.confirm()
          }}
        >
          <DialogHeader>
            <DialogTitle>Edit from here?</DialogTitle>
            <DialogDescription>
              Rewind chat to before this message. Your prompt and attachments
              return to the composer. Files the agent changed stay as they are.
            </DialogDescription>
          </DialogHeader>
          {rewind.failure ? (
            <p role="alert" className="text-destructive">
              {rewind.failure}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={rewind.rewinding}
              onClick={rewind.cancel}
            >
              Cancel
            </Button>
            <Button autoFocus type="submit" disabled={rewind.rewinding}>
              {rewind.rewinding ? "Rewinding…" : "Revert and keep changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

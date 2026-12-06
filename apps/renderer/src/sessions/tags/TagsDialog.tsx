import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TagsField } from "./TagsField"

/**
 * Edits a session's or repo's tags in a dialog (TagsField); Enter on an empty input
 * closes it.
 */
export function TagsDialog({
  open,
  onClose,
  tags,
  onChange,
}: {
  open: boolean
  onClose: () => void
  tags: ReadonlyArray<string>
  onChange: (tags: ReadonlyArray<string>) => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Tags</DialogTitle>
        </DialogHeader>
        {open ? (
          <TagsField tags={tags} onChange={onChange} onDone={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

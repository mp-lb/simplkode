import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TagsField } from "./TagsField"

/** Edits a list of tags in a dialog: a session's, or a draft's. */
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tags</DialogTitle>
        </DialogHeader>
        {open ? <TagsField tags={tags} onChange={onChange} /> : null}
      </DialogContent>
    </Dialog>
  )
}

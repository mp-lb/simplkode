import { useAtom } from "jotai"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TagEditor } from "./TagEditor"
import { tagEditorAtom } from "./tagEditorAtom"

/** Edits the tags of the session in `tagEditorAtom`. */
export function TagsDialog() {
  const [id, setId] = useAtom(tagEditorAtom)

  return (
    <Dialog
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) setId(null)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tags</DialogTitle>
        </DialogHeader>
        {id ? <TagEditor id={id} /> : null}
      </DialogContent>
    </Dialog>
  )
}

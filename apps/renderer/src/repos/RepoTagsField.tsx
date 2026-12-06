import { Tags } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { TagChip } from "../sessions/tags/TagChip"
import { TagsDialog } from "../sessions/tags/TagsDialog"

/**
 * The repo form's tags: its chips, and a button that opens the same tags
 * dialog a session's tags are edited in. `hint` (from its config file)
 * shows under them.
 */
export function RepoTagsField({
  tags,
  hint,
  onChange,
}: {
  tags: ReadonlyArray<string>
  hint: string | null
  onChange: (tags: ReadonlyArray<string>) => void
}) {
  const [editing, setEditing] = useState(false)

  return (
    <div className="flex flex-col gap-1.5">
      <Label>Tags</Label>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag) => (
          <TagChip key={tag} tag={tag} />
        ))}
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => setEditing(true)}
        >
          <Tags />
          {tags.length > 0 ? "Edit tags" : "Add tags"}
        </Button>
      </div>
      {hint ? <p className="text-muted-foreground">{hint}</p> : null}
      <TagsDialog
        open={editing}
        onClose={() => setEditing(false)}
        tags={tags}
        onChange={onChange}
      />
    </div>
  )
}

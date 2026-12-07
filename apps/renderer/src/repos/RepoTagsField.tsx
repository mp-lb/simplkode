import { Tags } from "lucide-react"
import { type ReactNode, useState } from "react"
import { Button } from "@/components/ui/button"
import { FieldLabel } from "./FieldLabel"
import { TagChip } from "../sessions/tags/TagChip"
import { TagsDialog } from "../sessions/tags/TagsDialog"

/**
 * The repo form's tags: its chips (or, while it has none, the ones it
 * inherits from its config file, dimmed), and a button that opens the same
 * tags dialog a session's tags are edited in. `hint` (from its config file)
 * shows under them.
 */
export function RepoTagsField({
  tags,
  inherited,
  hint,
  action,
  onChange,
}: {
  tags: ReadonlyArray<string>
  inherited: ReadonlyArray<string>
  hint: string | null
  action?: ReactNode
  onChange: (tags: ReadonlyArray<string>) => void
}) {
  const [editing, setEditing] = useState(false)

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel action={action}>Tags</FieldLabel>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag) => (
          <TagChip key={tag} tag={tag} />
        ))}
        {tags.length === 0
          ? inherited.map((tag) => <TagChip key={tag} tag={tag} suggested />)
          : null}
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

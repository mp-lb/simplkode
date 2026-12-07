import { Tags } from "lucide-react"
import { type ReactNode, useState } from "react"
import { Button } from "@/components/ui/button"
import { FieldLabel } from "./FieldLabel"
import type { RepoFieldMode } from "./repoFieldMode"
import { TagChip } from "../sessions/tags/TagChip"
import { TagsDialog } from "../sessions/tags/TagsDialog"

/**
 * The repo form's tags: its chips, and a button that opens the same tags
 * dialog a session's tags are edited in. While they inherit from the
 * repo's config file (`mode`), the file's tags show and the button is
 * disabled.
 */
export function RepoTagsField({
  tags,
  inherited,
  mode,
  action,
  onChange,
}: {
  tags: ReadonlyArray<string>
  inherited: ReadonlyArray<string>
  mode: RepoFieldMode
  action?: ReactNode
  onChange: (tags: ReadonlyArray<string>) => void
}) {
  const [editing, setEditing] = useState(false)
  const disabled = mode === "inherited"
  const shown = disabled ? inherited : tags

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel mode={mode} action={action}>
        Tags
      </FieldLabel>
      <div className="flex flex-wrap items-center gap-1.5">
        {shown.map((tag) => (
          <TagChip key={tag} tag={tag} suggested={disabled} />
        ))}
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={disabled}
          onClick={() => setEditing(true)}
        >
          <Tags />
          {shown.length > 0 ? "Edit tags" : "Add tags"}
        </Button>
      </div>
      <TagsDialog
        open={editing}
        onClose={() => setEditing(false)}
        tags={tags}
        onChange={onChange}
      />
    </div>
  )
}

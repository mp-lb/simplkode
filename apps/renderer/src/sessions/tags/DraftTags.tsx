import { useAtomValue } from "jotai"
import { Plus } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DraftSection } from "../draftSetup/DraftSection"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { addTag } from "./addTag"
import { TagChip } from "./TagChip"
import { TagsDialog } from "./TagsDialog"

/**
 * The tags a new chat will start with: each as a chip (greyed while
 * they're the organizer's suggestion) and "Add tag". While the sidebar
 * filters by tag, it offers those tags in one click.
 */
export function DraftTags({
  tags,
  suggested,
  onChange,
}: {
  tags: ReadonlyArray<string>
  suggested: boolean
  onChange: (tags: ReadonlyArray<string>) => void
}) {
  const [editing, setEditing] = useState(false)
  // Once taken, the filter's suggestion stays gone, so removing one of its tags sticks.
  const [filterTaken, setFilterTaken] = useState(false)
  const filtered = useAtomValue(tagFilterAtom).included

  const fromFilter = filterTaken
    ? []
    : filtered.filter((tag) => !tags.includes(tag))

  return (
    <DraftSection
      title="Tags"
      empty="No tags"
      isEmpty={tags.length === 0}
      actions={
        <>
          {fromFilter.length > 0 ? (
            <Badge
              variant="outline"
              render={<button type="button" />}
              title="Add the tags you're filtering by"
              className="cursor-pointer border-dashed text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => {
                setFilterTaken(true)
                onChange(fromFilter.reduce(addTag, tags))
              }}
            >
              <Plus />
              {fromFilter.join(", ")}
            </Badge>
          ) : null}
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => setEditing(true)}
          >
            <Plus />
            Add tag
          </Button>
          <TagsDialog
            open={editing}
            onClose={() => setEditing(false)}
            tags={tags}
            onChange={onChange}
          />
        </>
      }
    >
      {tags.map((tag) => (
        <TagChip
          key={tag}
          tag={tag}
          suggested={suggested}
          onRemove={() => onChange(tags.filter((other) => other !== tag))}
        />
      ))}
    </DraftSection>
  )
}

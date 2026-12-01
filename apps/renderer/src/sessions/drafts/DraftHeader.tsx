import { useAtomValue } from "jotai"
import { NotebookPen, Pin, PinOff, Plus, Tag, X } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { ActionButton } from "../ActionButton"
import { NotesRow } from "../notes/NotesRow"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { addTag } from "../tags/addTag"
import { TagsDialog } from "../tags/TagsDialog"

/** The labels a draft gives the chat it starts. */
export interface DraftLabels {
  readonly tags: ReadonlyArray<string>
  readonly notes: string
  readonly pinned: boolean
}

/**
 * A new chat's heading, with the tags, notes and pin it will start with:
 * its tags as chips (each with a × to remove it), then the buttons to edit
 * them, and its notes below. While the sidebar filters by tag, it suggests
 * those tags, added in one click.
 */
export function DraftHeader({
  labels,
  onChange,
}: {
  labels: DraftLabels
  onChange: (change: Partial<DraftLabels>) => void
}) {
  const [editingTags, setEditingTags] = useState(false)
  const [editingNotes, setEditingNotes] = useState(false)
  // Once taken, a suggestion stays gone, so removing one of its tags sticks.
  const [suggestionTaken, setSuggestionTaken] = useState(false)
  const filtered = useAtomValue(tagFilterAtom).included

  const suggested = suggestionTaken
    ? []
    : filtered.filter((tag) => !labels.tags.includes(tag))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-8 min-w-0 items-center gap-2">
        {/* A draft is a new session being written, so it keeps this heading. */}
        <h1 className="shrink-0 text-lg font-medium">New session</h1>
        <ul
          aria-label="Tags"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          {labels.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary" className="pr-0.5">
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  className="flex items-center opacity-60 hover:opacity-100"
                  onClick={() =>
                    onChange({
                      tags: labels.tags.filter((other) => other !== tag),
                    })
                  }
                >
                  <X />
                </button>
              </Badge>
            </li>
          ))}
          {suggested.length > 0 ? (
            <li>
              <Badge
                variant="outline"
                render={<button type="button" />}
                title="Add the tags you're filtering by"
                className="cursor-pointer border-dashed text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => {
                  setSuggestionTaken(true)
                  onChange({ tags: suggested.reduce(addTag, labels.tags) })
                }}
              >
                <Plus />
                {suggested.join(", ")}
              </Badge>
            </li>
          ) : null}
        </ul>
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <ActionButton label="Tags" onClick={() => setEditingTags(true)}>
            <Tag />
          </ActionButton>
          <ActionButton label="Notes" onClick={() => setEditingNotes(true)}>
            <NotebookPen />
          </ActionButton>
          <ActionButton
            label={labels.pinned ? "Unpin" : "Pin"}
            onClick={() => onChange({ pinned: !labels.pinned })}
          >
            {labels.pinned ? <PinOff /> : <Pin />}
          </ActionButton>
        </div>
      </div>
      <NotesRow
        className="rounded-md border px-3"
        notes={labels.notes}
        editing={editingNotes}
        onEditingChange={setEditingNotes}
        onSave={(notes) => onChange({ notes })}
      />
      <TagsDialog
        open={editingTags}
        onClose={() => setEditingTags(false)}
        tags={labels.tags}
        onChange={(tags) => onChange({ tags })}
      />
    </div>
  )
}

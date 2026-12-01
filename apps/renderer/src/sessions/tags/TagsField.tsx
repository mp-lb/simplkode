import { tagPattern } from "@mp-lb/simplcode-app"
import { Plus, X } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { addTag } from "./addTag"
import { useAllTags } from "./useAllTags"

/**
 * Edits a list of tags: remove one with its ×, add one by typing it and
 * pressing Enter, or by picking a tag another chat has. Each change goes to
 * `onChange` at once. For a session's tags, a draft's or a repo's.
 */
export function TagsField({
  tags,
  onChange: save,
  autoFocus = true,
}: {
  tags: ReadonlyArray<string>
  onChange: (tags: ReadonlyArray<string>) => void
  autoFocus?: boolean
}) {
  const allTags = useAllTags()
  const [text, setText] = useState("")
  const typed = text.trim()
  const invalid = typed !== "" && !tagPattern.test(typed)

  const suggestions = allTags.filter(
    (tag) =>
      !tags.includes(tag) && tag.toLowerCase().includes(typed.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-3">
      {tags.length > 0 ? (
        <ul aria-label="Tags" className="flex flex-wrap gap-1">
          {tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary" className="pr-0.5">
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  className="flex items-center opacity-60 hover:opacity-100"
                  onClick={() => save(tags.filter((other) => other !== tag))}
                >
                  <X />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-1">
        <Input
          autoFocus={autoFocus}
          placeholder="Add a tag"
          aria-label="Add a tag"
          aria-invalid={invalid}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || typed === "" || invalid) return
            event.preventDefault()
            save(addTag(tags, typed))
            setText("")
          }}
        />
        {invalid ? (
          <p role="alert" className="text-destructive">
            Use only letters, numbers, underscores and hyphens.
          </p>
        ) : null}
      </div>
      {suggestions.length > 0 ? (
        <ul aria-label="Other tags" className="flex flex-wrap gap-1">
          {suggestions.map((tag) => (
            <li key={tag}>
              <Badge
                variant="outline"
                render={<button type="button" />}
                className="cursor-pointer hover:bg-muted"
                onClick={() => {
                  save(addTag(tags, tag))
                  setText("")
                }}
              >
                <Plus />
                {tag}
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

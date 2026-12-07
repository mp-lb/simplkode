import { tagPattern } from "@mp-lb/simplkode-app"
import { type KeyboardEvent, useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { addTag } from "./addTag"
import { TagChip } from "./TagChip"
import { TagChoiceList } from "./TagChoiceList"
import { type TagChoice, tagChoices } from "./tagChoices"
import { useRankedTags } from "./useRankedTags"

/**
 * Edits a list of tags from the keyboard: type and press Enter to add the
 * best match (or the typed tag, when it's new), ↑/↓ to choose another,
 * Backspace on an empty input to remove the last tag, and Enter on an empty
 * input for `onDone`. Tags are offered most used first (useRankedTags).
 * Each change goes to `onChange` at once. For a session's tags or a repo's.
 */
export function TagsField({
  tags,
  onChange: save,
  onDone,
  autoFocus = true,
}: {
  tags: ReadonlyArray<string>
  onChange: (tags: ReadonlyArray<string>) => void
  onDone?: () => void
  autoFocus?: boolean
}) {
  const listId = useId()
  const ranked = useRankedTags()
  const [text, setText] = useState("")
  // The highlighted choice; none until something is typed or ↓ is pressed.
  const [active, setActive] = useState(-1)
  const typed = text.trim()
  const invalid = typed !== "" && !tagPattern.test(typed)
  const choices = tagChoices(ranked.tags, tags, typed)

  const type = (next: string) => {
    setText(next)
    setActive(next.trim() === "" ? -1 : 0)
  }

  const pick = (choice: TagChoice) => {
    save(addTag(tags, choice.tag))
    type("")
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]

    if (step !== undefined && choices.length > 0) {
      event.preventDefault()
      setActive((index) =>
        Math.min(Math.max(index + step, 0), choices.length - 1)
      )
    } else if (event.key === "Enter") {
      const choice = choices[active]

      if (choice) {
        event.preventDefault()
        pick(choice)
      } else if (typed === "" && onDone) {
        event.preventDefault()
        onDone()
      }
    } else if (event.key === "Backspace" && text === "" && tags.length > 0) {
      event.preventDefault()
      save(tags.slice(0, -1))
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {tags.length > 0 ? (
        <ul aria-label="Tags" className="flex flex-wrap gap-1">
          {tags.map((tag) => (
            <li key={tag}>
              <TagChip
                tag={tag}
                onRemove={() => save(tags.filter((other) => other !== tag))}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <Input
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={choices.length > 0}
        aria-controls={listId}
        aria-activedescendant={
          active >= 0 && choices[active] ? `${listId}-${active}` : undefined
        }
        aria-autocomplete="list"
        placeholder="Add a tag"
        aria-label="Add a tag"
        aria-invalid={invalid}
        value={text}
        onChange={(event) => type(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {invalid ? (
        <p role="alert" className="text-destructive">
          Use only letters, numbers, underscores and hyphens.
        </p>
      ) : null}
      {choices.length > 0 ? (
        <TagChoiceList
          id={listId}
          choices={choices}
          active={active}
          counts={ranked.counts}
          onActivate={setActive}
          onPick={pick}
        />
      ) : null}
    </div>
  )
}

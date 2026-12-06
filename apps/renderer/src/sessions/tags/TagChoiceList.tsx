import { Hash, Plus } from "lucide-react"
import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import type { TagChoice } from "./tagChoices"

/**
 * The tag editor's choices as a listbox under its input, the `active` one
 * highlighted and kept in view, each with how many chats use it. Pressing
 * one picks it without taking focus from the input.
 */
export function TagChoiceList({
  id,
  choices,
  active,
  counts,
  onActivate,
  onPick,
}: {
  id: string
  choices: ReadonlyArray<TagChoice>
  active: number
  counts: ReadonlyMap<string, number>
  onActivate: (index: number) => void
  onPick: (choice: TagChoice) => void
}) {
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" })
  }, [active])

  return (
    <ul
      ref={list}
      id={id}
      role="listbox"
      aria-label="Tags to add"
      className="flex max-h-56 flex-col overflow-y-auto"
    >
      {choices.map((choice, index) => (
        <li
          key={`${choice.isNew}:${choice.tag}`}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === active}
          className={cn(
            "flex cursor-pointer items-center gap-1.5 px-2 py-1 [&_svg]:size-3 [&_svg]:shrink-0",
            index === active && "bg-muted"
          )}
          onMouseMove={() => onActivate(index)}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(choice)}
        >
          {choice.isNew ? <Plus /> : <Hash />}
          <span className="min-w-0 flex-1 truncate">
            {choice.isNew ? `Create “${choice.tag}”` : choice.tag}
          </span>
          {choice.isNew ? null : (
            <span className="text-muted-foreground tabular-nums">
              {counts.get(choice.tag) ?? 0}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

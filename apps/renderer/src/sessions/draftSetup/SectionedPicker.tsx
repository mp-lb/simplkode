import { Plus } from "lucide-react"
import { type ReactNode, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { PickerSections } from "./pickerSections"

/**
 * An "Add …" button opening one search over `sections`: what the sidebar
 * filters by, then recent choices, then the rest. Picking one adds it.
 * With `create`, a search that names something new offers to add that.
 */
export function SectionedPicker<T>({
  label,
  placeholder,
  empty,
  sections,
  keyOf,
  keywordsOf,
  onPick,
  create,
}: {
  label: string
  placeholder: string
  /** What shows when the search matches nothing (and can't be added). */
  empty: (typed: string) => string
  sections: PickerSections<T>
  /** Tells choices apart, and is what the search matches. */
  keyOf: (choice: T) => string
  keywordsOf?: (choice: T) => ReadonlyArray<string>
  onPick: (choice: T) => void
  create?: {
    /** Whether the search can be added as it is. */
    accepts: (typed: string) => boolean
    onCreate: (typed: string) => void
  }
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const typed = search.trim()
  const choices = [...sections.current, ...sections.recent, ...sections.rest]

  const creatable =
    create !== undefined &&
    create.accepts(typed) &&
    !choices.some(
      (choice) => keyOf(choice).toLowerCase() === typed.toLowerCase()
    )

  const close = () => {
    setOpen(false)
    setSearch("")
  }

  const group = (heading: string | undefined, items: ReadonlyArray<T>) =>
    items.length > 0 ? (
      <CommandGroup heading={heading}>
        {items.map((choice) => (
          <CommandItem
            key={keyOf(choice)}
            value={keyOf(choice)}
            {...(keywordsOf ? { keywords: [...keywordsOf(choice)] } : {})}
            onSelect={() => {
              close()
              onPick(choice)
            }}
          >
            {keyOf(choice)}
          </CommandItem>
        ))}
      </CommandGroup>
    ) : null

  const sectioned = sections.current.length + sections.recent.length > 0
  let createItem: ReactNode = null

  if (creatable) {
    createItem = (
      <CommandItem
        forceMount
        value={`\u0000create:${typed}`}
        onSelect={() => {
          close()
          create.onCreate(typed)
        }}
      >
        <Plus />
        Add “{typed}”
      </CommandItem>
    )
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : close())}
    >
      <PopoverTrigger
        render={
          <Button size="xs" variant="ghost" className="text-muted-foreground" />
        }
      >
        <Plus />
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandInput
            placeholder={placeholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {creatable ? null : <CommandEmpty>{empty(typed)}</CommandEmpty>}
            {group("Current filter", sections.current)}
            {group("Recent", sections.recent)}
            {group(sectioned ? "All" : undefined, sections.rest)}
            {createItem}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

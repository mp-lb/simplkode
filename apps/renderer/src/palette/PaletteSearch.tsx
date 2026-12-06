import { useState } from "react"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from "@/components/ui/command"
import type { PaletteItem } from "./PaletteItem"
import { PaletteRow } from "./PaletteRow"
import { rankPaletteItems } from "./rankPaletteItems"

/** The palette's search box and results. Mounted only while it's open, so the search clears on close. */
export function PaletteSearch({
  items,
  onSelect,
}: {
  items: ReadonlyArray<PaletteItem>
  onSelect: (item: PaletteItem) => void
}) {
  const [search, setSearch] = useState("")
  const results = rankPaletteItems(items, search)

  return (
    <Command shouldFilter={false}>
      <CommandInput
        autoFocus
        value={search}
        onValueChange={setSearch}
        placeholder="Search commands, chats and repos"
      />
      <CommandList>
        <CommandEmpty>Nothing found.</CommandEmpty>
        {/* No headings: results stay in best-match order, their icons saying what each is. */}
        <CommandGroup>
          {results.map((item) => (
            <PaletteRow key={item.id} item={item} onSelect={onSelect} />
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

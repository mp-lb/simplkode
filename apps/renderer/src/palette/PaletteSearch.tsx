import { useState } from "react"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from "@/components/ui/command"
import { groupPaletteItems } from "./groupPaletteItems"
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
  const groups = groupPaletteItems(rankPaletteItems(items, search))

  return (
    <Command shouldFilter={false}>
      <CommandInput
        autoFocus
        value={search}
        onValueChange={setSearch}
        placeholder="Search commands and chats"
      />
      <CommandList>
        <CommandEmpty>Nothing found.</CommandEmpty>
        {groups.map(({ group, items }) => (
          <CommandGroup key={group} heading={group}>
            {items.map((item) => (
              <PaletteRow key={item.id} item={item} onSelect={onSelect} />
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  )
}

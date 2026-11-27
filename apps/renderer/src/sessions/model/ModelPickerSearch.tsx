import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"

/** The picker's search box: type to filter, arrows to move, Enter to pick. */
export function ModelPickerSearch({
  query,
  onQueryChange,
  onMove,
  onPick,
}: {
  query: string
  onQueryChange: (query: string) => void
  onMove: (offset: number) => void
  onPick: () => void
}) {
  return (
    <div className="relative border-t p-1">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        autoFocus
        aria-label="Search models"
        autoComplete="off"
        className="h-8 pl-8"
        placeholder="Search models"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            onMove(event.key === "ArrowDown" ? 1 : -1)
          } else if (event.key === "Enter") {
            event.preventDefault()
            onPick()
          }
        }}
      />
    </div>
  )
}

import { Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"

/**
 * A dashed "+ a, b" chip offering, in one click, what the sidebar filters
 * by (`names`) for a new chat; `title` says what it adds.
 */
export function FilterSuggestion({
  names,
  title,
  onTake,
}: {
  names: ReadonlyArray<string>
  title: string
  onTake: () => void
}) {
  return (
    <Badge
      variant="outline"
      render={<button type="button" />}
      title={title}
      className="cursor-pointer border-dashed text-muted-foreground hover:bg-muted hover:text-foreground"
      onClick={onTake}
    >
      <Plus />
      {names.join(", ")}
    </Badge>
  )
}

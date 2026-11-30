import { useSetAtom } from "jotai"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { noTagFilter, type TagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

/**
 * Says the sidebar is filtered, while its panel is closed, so chats never go
 * missing without a reason in sight. Clicking it opens the panel.
 */
export function TagFilterStrip({ filter }: { filter: TagFilter }) {
  const setState = useSetAtom(tagFilterAtom)

  const parts = [
    filter.included.join(filter.match === "all" ? " + " : " or "),
    ...filter.excluded.map((tag) => `not ${tag}`),
  ].filter((part) => part !== "")

  return (
    <div className="flex items-center gap-1 border-b bg-muted/40 py-1 pr-1 pl-3 text-xs">
      <button
        type="button"
        className="min-w-0 flex-1 truncate text-left"
        onClick={() => setState((current) => ({ ...current, open: true }))}
      >
        <span className="text-muted-foreground">Showing </span>
        {parts.join(" · ")}
      </button>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Clear the tag filter"
        onClick={() => setState((current) => ({ ...current, ...noTagFilter }))}
      >
        <X />
      </Button>
    </div>
  )
}

import { useAtom } from "jotai"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { cycleTag, isFiltering, noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

/**
 * The tag filter, at the top of the sidebar while open: each tag is a chip
 * that cycles off → shown (filled) → hidden (struck through). With two or
 * more shown, All or Any says whether chats need all of them or one.
 */
export function TagFilterPanel({ tags }: { tags: ReadonlyArray<string> }) {
  const [state, setState] = useAtom(tagFilterAtom)
  const included = state.included.filter((tag) => tags.includes(tag))

  return (
    <div className="flex flex-col gap-2 border-b px-3 py-2">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span>Click a tag to show it, again to hide it</span>
        <Button
          size="icon-xs"
          variant="ghost"
          className="ml-auto"
          aria-label="Close the tag filter"
          onClick={() => setState((current) => ({ ...current, open: false }))}
        >
          <X />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1">
        {tags.map((tag) => {
          const shown = state.included.includes(tag)
          const hidden = state.excluded.includes(tag)

          return (
            <Button
              key={tag}
              size="xs"
              variant={shown ? "default" : hidden ? "destructive" : "outline"}
              aria-label={`${tag}: ${shown ? "shown" : hidden ? "hidden" : "not filtered"}`}
              className={cn(hidden && "line-through")}
              onClick={() =>
                setState((current) => ({
                  ...current,
                  ...cycleTag(current, tag),
                }))
              }
            >
              {tag}
            </Button>
          )
        })}
      </div>
      {included.length >= 2 || isFiltering(state) ? (
        <div className="flex items-center gap-1">
          {included.length >= 2 ? (
            <>
              <span className="text-xs text-muted-foreground">
                Show chats with
              </span>
              {(["any", "all"] as const).map((match) => (
                <Button
                  key={match}
                  size="xs"
                  variant={state.match === match ? "secondary" : "ghost"}
                  aria-pressed={state.match === match}
                  onClick={() => setState((current) => ({ ...current, match }))}
                >
                  {match === "any" ? "Any of them" : "All of them"}
                </Button>
              ))}
            </>
          ) : null}
          {isFiltering(state) ? (
            <Button
              size="xs"
              variant="ghost"
              className="ml-auto text-muted-foreground"
              onClick={() =>
                setState((current) => ({ ...current, ...noTagFilter }))
              }
            >
              Clear
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

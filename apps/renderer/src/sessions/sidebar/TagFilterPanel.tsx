import { useAtom } from "jotai"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { isMac } from "../../shortcuts/isMac"
import { clickTag, noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

/**
 * The tag filter, at the top of the sidebar while open. Tags work like tabs:
 * a click shows just that tag, ⌘/Ctrl-click adds one, and shift-click hides
 * chats with one (struck through). With two or
 * more shown, All or Any says whether chats need all of them or one.
 */
export function TagFilterPanel({
  tags,
  filtering,
}: {
  tags: ReadonlyArray<string>
  /** Whether any tag currently filters; the panel stays open until it's cleared. */
  filtering: boolean
}) {
  const [state, setState] = useAtom(tagFilterAtom)
  const included = state.included.filter((tag) => tags.includes(tag))

  return (
    <div className="flex flex-col gap-2 border-b px-3 py-2">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span>
          Click a tag to show it, {isMac() ? "⌘" : "Ctrl"}-click to add one,
          shift-click to hide one
        </span>
        {/* Clearing is the only way to close it while it filters. */}
        <Button
          size="xs"
          variant="ghost"
          className="ml-auto"
          onClick={() =>
            setState((current) => ({ ...current, ...noTagFilter, open: false }))
          }
        >
          {filtering ? "Clear" : "Close"}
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
              onClick={(event) =>
                setState((current) => ({
                  ...current,
                  ...clickTag(
                    current,
                    tag,
                    // ⌘-click adds, as in Finder (Ctrl-click opens the
                    // context menu on macOS); Ctrl elsewhere.
                    (isMac() ? event.metaKey : event.ctrlKey)
                      ? "add"
                      : event.shiftKey
                        ? "hide"
                        : "only"
                  ),
                  // Deselecting everything later leaves it open.
                  open: true,
                }))
              }
            >
              {tag}
            </Button>
          )
        })}
      </div>
      {included.length >= 2 ? (
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground">Show chats with</span>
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
        </div>
      ) : null}
    </div>
  )
}

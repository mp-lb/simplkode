import { useAtom } from "jotai"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { isMac } from "../../shortcuts/isMac"
import { TagContextMenu } from "../tags/TagContextMenu"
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
      <div className="flex items-start gap-1">
        {/* The keys show on hover, after a pause, rather than as text. */}
        <TooltipProvider delay={600}>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {tags.length === 0 ? (
              <p className="py-0.5 text-xs text-muted-foreground">
                No tags yet. Tag a chat with the tag button in its header, or
                press {isMac() ? "⌘" : "Ctrl"}+T with it selected, to filter by
                tags.
              </p>
            ) : null}
            {tags.map((tag) => {
              const shown = state.included.includes(tag)
              const hidden = state.excluded.includes(tag)

              return (
                <Tooltip key={tag}>
                  <TagContextMenu tag={tag}>
                    <TooltipTrigger
                      render={
                        <Button
                          size="xs"
                          variant={
                            shown
                              ? "default"
                              : hidden
                                ? "destructive"
                                : "outline"
                          }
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
                        />
                      }
                    >
                      {tag}
                    </TooltipTrigger>
                  </TagContextMenu>
                  <TooltipContent>
                    {isMac() ? "⌘" : "Ctrl"}-click to add to selection,
                    shift-click to hide
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        </TooltipProvider>
        {/* Clearing is the only way to close it while it filters. */}
        <Button
          size="xs"
          variant="ghost"
          className="shrink-0 text-muted-foreground"
          onClick={() =>
            setState((current) => ({ ...current, ...noTagFilter, open: false }))
          }
        >
          {filtering ? "Clear" : "Close"}
        </Button>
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

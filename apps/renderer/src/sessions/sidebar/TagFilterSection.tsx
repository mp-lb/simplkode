import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import type { TagFilter } from "./tagFilter"

const MODES: ReadonlyArray<{
  mode: TagFilter["mode"]
  label: string
  hint: string
}> = [
  { mode: "all", label: "All", hint: "Chats with every picked tag" },
  { mode: "any", label: "Any", hint: "Chats with at least one picked tag" },
  { mode: "not", label: "Not", hint: "Chats with none of the picked tags" },
]

/**
 * The sidebar's tag filter, as a collapsible section: every tag as a toggle,
 * and whether chats need all of the picked tags, any of them, or none.
 */
export function TagFilterSection({
  tags,
  filter,
  open,
  onToggleOpen,
  onSetMode,
  onToggleTag,
  onClear,
}: {
  tags: ReadonlyArray<string>
  filter: TagFilter
  open: boolean
  onToggleOpen: () => void
  onSetMode: (mode: TagFilter["mode"]) => void
  onToggleTag: (tag: string) => void
  onClear: () => void
}) {
  return (
    <SidebarGroup className="py-1">
      <SidebarGroupLabel
        render={<button type="button" />}
        aria-expanded={open}
        onClick={onToggleOpen}
        className="w-full cursor-pointer gap-1 hover:text-sidebar-foreground"
      >
        Tags
        {filter.tags.length > 0 ? (
          <span className="ml-auto text-sidebar-foreground tabular-nums">
            {filter.mode === "not" ? "not " : ""}
            {filter.tags.length}
          </span>
        ) : (
          <span className="ml-auto" />
        )}
        <ChevronDown
          className={cn("transition-transform", !open && "-rotate-90")}
        />
      </SidebarGroupLabel>
      {open ? (
        <SidebarGroupContent className="flex flex-col gap-2 px-2 pt-1 pb-2">
          <div className="flex items-center gap-1">
            {MODES.map(({ mode, label, hint }) => (
              <Button
                key={mode}
                size="xs"
                variant={filter.mode === mode ? "secondary" : "ghost"}
                aria-pressed={filter.mode === mode}
                title={hint}
                onClick={() => onSetMode(mode)}
              >
                {label}
              </Button>
            ))}
            {filter.tags.length > 0 ? (
              <Button
                size="xs"
                variant="ghost"
                className="ml-auto text-muted-foreground"
                onClick={onClear}
              >
                Clear
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => {
              const picked = filter.tags.includes(tag)

              return (
                <Button
                  key={tag}
                  size="xs"
                  variant={picked ? "default" : "outline"}
                  aria-pressed={picked}
                  onClick={() => onToggleTag(tag)}
                >
                  {tag}
                </Button>
              )
            })}
          </div>
        </SidebarGroupContent>
      ) : null}
    </SidebarGroup>
  )
}

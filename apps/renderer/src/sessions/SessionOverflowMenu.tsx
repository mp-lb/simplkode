import { useAtom } from "jotai"
import { Ellipsis } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { feedViewAtom } from "./feed/feedViewAtom"
import { type FeedView, feedViews } from "./feed/feedViews"
import { scrollDebugAtom } from "./scroll/scrollDebugAtom"

/** The session header's last button: less common options, such as the feed and debug overlays. */
export function SessionOverflowMenu() {
  const [view, setView] = useAtom(feedViewAtom)
  const [scrollDebug, setScrollDebug] = useAtom(scrollDebugAtom)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label="More options" />
        }
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Feed</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={view}
            onValueChange={(value) => setView(value as FeedView)}
          >
            {Object.entries(feedViews).map(([value, { label, debug }]) => (
              <DropdownMenuRadioItem key={value} value={value}>
                {label}
                {debug ? (
                  <span className="text-muted-foreground">(debug)</span>
                ) : null}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Debug</DropdownMenuLabel>
          <DropdownMenuCheckboxItem
            checked={scrollDebug}
            onCheckedChange={setScrollDebug}
          >
            Scroll follow
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

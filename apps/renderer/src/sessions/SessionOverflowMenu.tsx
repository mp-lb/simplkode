import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom, useSetAtom } from "jotai"
import { Bot, Ellipsis, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSessionLabels } from "./data/useSessionLabels"
import { useDraftCreator } from "./drafts/useDraftCreator"
import { feedViewAtom } from "./feed/feedViewAtom"
import { type FeedView, feedViews } from "./feed/feedViews"
import { sessionInfoAtom } from "./info/sessionInfoAtom"

/** The session header's last button: less common options, such as info and the feed. */
export function SessionOverflowMenu({ id }: { id: SessionId }) {
  const [view, setView] = useAtom(feedViewAtom)
  const showInfo = useSetAtom(sessionInfoAtom)
  const draftedBy = useSessionLabels().get(id)?.draftedBy
  const creator = useDraftCreator(draftedBy)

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
        {draftedBy ? (
          <>
            <DropdownMenuItem disabled={!creator.open} onClick={creator.open}>
              <Bot />
              <span className="min-w-0 break-words">
                Drafted by {creator.title}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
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
        <DropdownMenuItem onClick={() => showInfo(id)}>
          <Info />
          Info
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

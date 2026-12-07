import type { SessionId } from "@mp-lb/simplcode-sessions"
import { Tags } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useSessionLabels } from "./data/useSessionLabels"
import { SessionLabels } from "./SessionLabels"

/**
 * A session's repos and tags behind a button, for a header too narrow to
 * show them beside the title (a phone). Hidden while it has neither.
 */
export function SessionLabelsButton({ id }: { id: SessionId }) {
  const labels = useSessionLabels().get(id)
  if (!labels?.repos.length && !labels?.tags.length) return null

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label="Tags and repos" />
        }
      >
        <Tags />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <SessionLabels id={id} wrap />
      </PopoverContent>
    </Popover>
  )
}

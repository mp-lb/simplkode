import type { SessionId } from "@mp-lb/simplcode-sessions"
import { Badge } from "@/components/ui/badge"
import { useSessionLabels } from "../data/useSessionLabels"

/** A session's tags as chips, for beside its title. */
export function SessionTags({ id }: { id: SessionId }) {
  const tags = useSessionLabels().get(id)?.tags ?? []

  if (tags.length === 0) return null

  return (
    <ul
      aria-label="Tags"
      className="flex min-w-0 shrink items-center gap-1 overflow-hidden"
    >
      {tags.map((tag) => (
        <li key={tag}>
          <Badge variant="secondary">{tag}</Badge>
        </li>
      ))}
    </ul>
  )
}

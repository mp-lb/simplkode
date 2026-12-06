import { Pin } from "lucide-react"
import { TagIcon } from "../tags/TagIcon"

/**
 * The contents of a tag filter chip: optional pin mark, folder or hash icon,
 * tag name, and active chat count. Shared by the visible chips and the hidden
 * measurement strip so their widths match exactly.
 */
export function TagFilterChipContent({
  tag,
  pinned,
  repo,
  count,
}: {
  tag: string
  pinned: boolean
  repo: boolean
  count: number
}) {
  return (
    <>
      {pinned ? <Pin aria-hidden className="size-3 opacity-60" /> : null}
      <TagIcon repo={repo} className="size-3 opacity-60" />
      {tag}
      {/* None for a tag only snoozed chats, or none, have. */}
      {count ? <span className="tabular-nums opacity-60">{count}</span> : null}
    </>
  )
}

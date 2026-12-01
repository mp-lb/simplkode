import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useSetAtom } from "jotai"
import { Badge } from "@/components/ui/badge"
import { useSessionLabels } from "../data/useSessionLabels"
import { filterByTag } from "../sidebar/tagFilter"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { TagContextMenu } from "./TagContextMenu"

/**
 * A session's tags as chips, for beside its title. Clicking one filters the
 * sidebar by it: just that tag, or added to a filter that's already on.
 * Right-clicking one opens its menu (TagContextMenu).
 */
export function SessionTags({ id }: { id: SessionId }) {
  const tags = useSessionLabels().get(id)?.tags ?? []
  const setTagFilter = useSetAtom(tagFilterAtom)

  if (tags.length === 0) return null

  return (
    <ul
      aria-label="Tags"
      className="flex min-w-0 shrink items-center gap-1 overflow-hidden"
    >
      {tags.map((tag) => (
        <li key={tag} className="flex">
          <TagContextMenu tag={tag}>
            <button
              type="button"
              title={`Filter by ${tag}`}
              className="flex cursor-pointer items-center"
              onClick={() =>
                setTagFilter((current) => ({
                  ...current,
                  ...filterByTag(current, tag),
                }))
              }
            >
              <Badge variant="secondary" className="hover:bg-secondary/70">
                {tag}
              </Badge>
            </button>
          </TagContextMenu>
        </li>
      ))}
    </ul>
  )
}

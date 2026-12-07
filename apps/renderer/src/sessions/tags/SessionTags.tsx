import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { useSessionLabels } from "../data/useSessionLabels"
import { filterByTag } from "../sidebar/tagFilter"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { TagChip } from "./TagChip"
import { TagContextMenu } from "./TagContextMenu"

/**
 * A session's tags as chip list items for SessionLabels. Clicking one filters the
 * sidebar by it: just that tag, or added to a filter that's already on.
 * Right-clicking one opens its menu (TagContextMenu).
 */
export function SessionTags({ id }: { id: SessionId }) {
  const tags = useSessionLabels().get(id)?.tags ?? []
  const setTagFilter = useSetAtom(tagFilterAtom)

  return tags.map((tag) => (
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
          <TagChip tag={tag} className="hover:bg-secondary/70" />
        </button>
      </TagContextMenu>
    </li>
  ))
}

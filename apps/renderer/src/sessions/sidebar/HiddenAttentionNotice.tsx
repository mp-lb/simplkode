import { useSetAtom } from "jotai"
import { noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

/**
 * While the tag filter is on, says how many chats it hides that need the
 * user, so nothing urgent goes unseen. Clicking it clears the filter.
 */
export function HiddenAttentionNotice({ count }: { count: number }) {
  const setTagFilter = useSetAtom(tagFilterAtom)

  return (
    <button
      type="button"
      className="w-full border-b px-3 py-1.5 text-left text-xs text-amber-600 hover:bg-muted/50"
      onClick={() =>
        setTagFilter((current) => ({ ...current, ...noTagFilter, open: false }))
      }
    >
      {count} {count === 1 ? "chat" : "chats"} outside this filter{" "}
      {count === 1 ? "needs" : "need"} attention · Show all
    </button>
  )
}

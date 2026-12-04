import { useAtom, useSetAtom } from "jotai"
import type { ReactElement } from "react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { clickTag } from "../sidebar/tagFilter"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { canPinAnother, togglePinnedTag } from "./pinnedTagList"
import { deleteTagAtom } from "./deleteTagAtom"
import { renameTagAtom } from "./renameTagAtom"
import { usePinnedTags } from "./usePinnedTags"
import { useSavePinnedTags } from "./useSavePinnedTags"

/**
 * A tag's right-click menu, wherever the tag shows (the filter, a chat's
 * header): what the modifier clicks do (add to or remove from the filter's
 * selection, filter it out or stop), then pinning it to the front of the
 * filter (while there's room), renaming it and deleting it. A repo's slug,
 * which counts as a tag, can't be renamed or deleted here. A plain click, which shows just this
 * tag, isn't in it.
 */
export function TagContextMenu({
  tag,
  repo = false,
  children,
}: {
  tag: string
  /** Whether it's a repo's slug rather than a tag of the user's. */
  repo?: boolean
  /** The tag's chip, which the menu opens on. */
  children: ReactElement
}) {
  const [filter, setFilter] = useAtom(tagFilterAtom)
  const rename = useSetAtom(renameTagAtom)
  const remove = useSetAtom(deleteTagAtom)
  const shown = filter.included.includes(tag)
  const hidden = filter.excluded.includes(tag)
  const pinnedTags = usePinnedTags()
  const savePinnedTags = useSavePinnedTags()
  const pinned = pinnedTags.includes(tag)

  const apply = (action: "add" | "hide") =>
    setFilter((current) => ({
      ...current,
      ...clickTag(current, tag, action),
    }))

  return (
    <ContextMenu>
      <ContextMenuTrigger render={children} />
      <ContextMenuContent className="w-48">
        <ContextMenuItem onClick={() => apply("add")}>
          {shown ? "Remove from selection" : "Add to selection"}
        </ContextMenuItem>
        <ContextMenuItem onClick={() => apply("hide")}>
          {hidden ? "Stop filtering out" : "Filter out"}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          disabled={!pinned && !canPinAnother(pinnedTags)}
          onClick={() => savePinnedTags(togglePinnedTag(pinnedTags, tag))}
        >
          {pinned
            ? "Unpin"
            : canPinAnother(pinnedTags)
              ? "Pin"
              : "Pin (unpin one first)"}
        </ContextMenuItem>
        {repo ? null : (
          <>
            <ContextMenuItem onClick={() => rename(tag)}>
              Rename…
            </ContextMenuItem>
            <ContextMenuItem variant="destructive" onClick={() => remove(tag)}>
              Delete…
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  )
}

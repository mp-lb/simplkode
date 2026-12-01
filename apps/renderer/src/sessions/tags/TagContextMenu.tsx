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
import { renameTagAtom } from "./renameTagAtom"

/**
 * A tag's right-click menu, wherever the tag shows (the filter, a chat's
 * header): what the modifier clicks do (add to or remove from the filter's
 * selection, filter it out or stop), then renaming it. A plain click, which
 * shows just this tag, isn't in it.
 */
export function TagContextMenu({
  tag,
  children,
}: {
  tag: string
  /** The tag's chip, which the menu opens on. */
  children: ReactElement
}) {
  const [filter, setFilter] = useAtom(tagFilterAtom)
  const rename = useSetAtom(renameTagAtom)
  const shown = filter.included.includes(tag)
  const hidden = filter.excluded.includes(tag)

  const apply = (action: "add" | "hide") =>
    setFilter((current) => ({
      ...current,
      ...clickTag(current, tag, action),
      open: true,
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
        <ContextMenuItem onClick={() => rename(tag)}>Rename…</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

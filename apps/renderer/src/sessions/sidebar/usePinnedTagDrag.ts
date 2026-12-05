import { type DragEvent, useState } from "react"
import { movePinnedTag } from "../tags/pinnedTagList"
import { useSavePinnedTags } from "../tags/useSavePinnedTags"

/** Where a dragged pinned tag would land: before or after `tag`. */
export type PinnedTagDrop = {
  readonly tag: string
  readonly edge: "before" | "after"
}

/**
 * Drag and drop for the pinned tags in the tag filter (horizontal row or
 * vertical menu): the props for each pinned item, and where the dragged one
 * would land. Dropping saves the new order.
 */
export function usePinnedTagDrag(
  pinned: ReadonlyArray<string>,
  axis: "x" | "y" = "x"
) {
  const save = useSavePinnedTags()
  const [dragging, setDragging] = useState<string | null>(null)
  const [drop, setDrop] = useState<PinnedTagDrop | null>(null)

  const end = () => {
    setDragging(null)
    setDrop(null)
  }

  const chipProps = (tag: string) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = "move"
      setDragging(tag)
    },
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (dragging === null) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "move"
      const box = event.currentTarget.getBoundingClientRect()

      const edge =
        axis === "y"
          ? event.clientY < box.top + box.height / 2
            ? "before"
            : "after"
          : event.clientX < box.left + box.width / 2
            ? "before"
            : "after"

      if (drop?.tag !== tag || drop.edge !== edge) setDrop({ tag, edge })
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      if (dragging !== null && drop !== null && dragging !== drop.tag)
        save(movePinnedTag(pinned, dragging, drop.tag, drop.edge))
      end()
    },
    onDragEnd: end,
  })

  return { chipProps, drop, dragging }
}

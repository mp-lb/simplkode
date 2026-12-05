import type { Repo } from "@mp-lb/simplcode-app"
import { FileCog, Pin, PinOff, Trash2 } from "lucide-react"
import type { ReactElement } from "react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"

/**
 * A repo card's right-click menu: pin or unpin it, write its settings to
 * `.simplcode/config.yaml`, and delete it (which asks first).
 */
export function RepoContextMenu({
  repo,
  onPin,
  onWriteConfig,
  onDelete,
  children,
}: {
  repo: Repo
  onPin: (pinned: boolean) => void
  onWriteConfig: () => void
  onDelete: () => void
  /** The card, which the menu opens on. */
  children: ReactElement
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger render={children} />
      <ContextMenuContent className="w-52">
        <ContextMenuItem onClick={() => onPin(!repo.pinned)}>
          {repo.pinned ? <PinOff /> : <Pin />}
          {repo.pinned ? "Unpin" : "Pin"}
        </ContextMenuItem>
        <ContextMenuItem onClick={onWriteConfig}>
          <FileCog />
          Write config.yaml
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onClick={onDelete}>
          <Trash2 />
          Delete…
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

import type { Repo } from "@mp-lb/simplkode-app"
import { Download, FileCog, GitBranch, Pin, PinOff, Trash2 } from "lucide-react"
import type { ReactElement } from "react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"

/**
 * A repo card's right-click menu: clone it when it isn't on this machine,
 * open the git dialog on just it, pin or unpin it, write its settings to
 * `.simplkode/config.yaml`, and delete it (which asks first). Clone and Git
 * show only when they're given.
 */
export function RepoContextMenu({
  repo,
  onClone,
  onGit,
  onPin,
  onWriteConfig,
  onDelete,
  children,
}: {
  repo: Repo
  onClone: (() => void) | null
  onGit: (() => void) | null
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
        {onClone ? (
          <ContextMenuItem onClick={onClone}>
            <Download />
            Clone
          </ContextMenuItem>
        ) : null}
        {onGit ? (
          <ContextMenuItem onClick={onGit}>
            <GitBranch />
            Git…
          </ContextMenuItem>
        ) : null}
        {onClone || onGit ? <ContextMenuSeparator /> : null}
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

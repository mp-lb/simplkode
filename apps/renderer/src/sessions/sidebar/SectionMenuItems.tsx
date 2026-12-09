import { Archive, PinOff, Square, Trash2 } from "lucide-react"
import type { ComponentType } from "react"
import { ContextMenuItem } from "@/components/ui/context-menu"
import type { SectionAction } from "./SectionAction"

const ITEMS: Record<
  SectionAction,
  { label: string; icon: ComponentType; destructive?: boolean }
> = {
  unpin_all: { label: "Unpin all", icon: PinOff },
  stop_all: { label: "Stop all", icon: Square },
  archive_all: { label: "Archive all", icon: Archive },
  delete_archived: {
    label: "Delete archived chats…",
    icon: Trash2,
    destructive: true,
  },
}

/** A section heading's right-click menu: its actions, each run by `onRun`. */
export function SectionMenuItems({
  actions,
  onRun,
}: {
  actions: ReadonlyArray<SectionAction>
  onRun: (action: SectionAction) => void
}) {
  return actions.map((action) => {
    const { label, icon: Icon, destructive } = ITEMS[action]

    return (
      <ContextMenuItem
        key={action}
        variant={destructive ? "destructive" : "default"}
        onClick={() => onRun(action)}
      >
        <Icon />
        {label}
      </ContextMenuItem>
    )
  })
}

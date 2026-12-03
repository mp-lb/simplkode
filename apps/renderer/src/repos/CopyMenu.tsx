import { Copy } from "lucide-react"
import type { ReactElement } from "react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"

/** Right-clicking `children` offers to copy `text`, under `label`. */
export function CopyMenu({
  text,
  label,
  children,
}: {
  text: string
  label: string
  children: ReactElement
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger render={children} />
      <ContextMenuContent>
        <ContextMenuItem
          onClick={() => void navigator.clipboard.writeText(text)}
        >
          <Copy />
          {label}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

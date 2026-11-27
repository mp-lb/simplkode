import type { ToolKind } from "@mp-lb/simplcode-sessions"
import {
  Bot,
  FilePen,
  Globe,
  type LucideIcon,
  Search,
  SquareTerminal,
  Wrench,
} from "lucide-react"

/** The icon for each kind of action the agent takes. */
export const toolIcons: Record<ToolKind, LucideIcon> = {
  command: SquareTerminal,
  edit: FilePen,
  search: Search,
  web: Globe,
  agent: Bot,
  other: Wrench,
}

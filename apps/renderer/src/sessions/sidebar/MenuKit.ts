import type { ComponentType, ReactNode } from "react"

/** The parts of a menu the items render with: a dropdown's or a context menu's. */
export type MenuKit = {
  Item: ComponentType<{ onClick?: () => void; children?: ReactNode }>
  Group: ComponentType<{ children?: ReactNode }>
  Label: ComponentType<{ children?: ReactNode }>
  Separator: ComponentType
  Sub: ComponentType<{ children?: ReactNode }>
  SubTrigger: ComponentType<{ children?: ReactNode }>
  SubContent: ComponentType<{ children?: ReactNode }>
}

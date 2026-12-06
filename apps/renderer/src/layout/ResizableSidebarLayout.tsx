import { useAtom, useAtomValue } from "jotai"
import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react"
import {
  type Layout,
  type LayoutChangedMeta,
  usePanelRef,
} from "react-resizable-panels"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { appScreenAtom } from "../appScreen/appScreenAtom"
import { sidebarHiddenAtom } from "./sidebarHiddenAtom"
import { sidebarWidth } from "./sidebarWidth"
import { sidebarWidthAtom } from "./sidebarWidthAtom"

type ResizableSidebarLayoutProps = {
  sidebar: ReactNode
  children: ReactNode
}

/**
 * A sidebar the person can drag to resize. Its width is remembered, kept in
 * pixels when the window resizes, and reset by double-clicking the handle.
 * It collapses when the sidebar is hidden, or dragged past its minimum.
 */
export function ResizableSidebarLayout({
  sidebar,
  children,
}: ResizableSidebarLayoutProps) {
  const [width, setWidth] = useAtom(sidebarWidthAtom)
  const [hidden, setHidden] = useAtom(sidebarHiddenAtom)
  // A screen that was hidden catches up when it shows again.
  const screen = useAtomValue(appScreenAtom)
  // Frozen on mount so saving a dragged width doesn't re-register the panel.
  const [initialWidth] = useState(() => width)
  const sidebarRef = usePanelRef()
  const sidebarElementRef = useRef<HTMLDivElement | null>(null)
  const mainElementRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const panel = sidebarRef.current
    if (!panel || panel.isCollapsed() === hidden) return
    if (hidden) panel.collapse()
    else panel.expand()
  }, [hidden, screen, sidebarRef])

  // Saved once a user resize finishes, computed from the committed layout
  // percentage rather than DOM offsetWidth (which updates after this callback).
  const saveWidth = (
    layout: Layout,
    { isUserInteraction }: LayoutChangedMeta
  ) => {
    if (!isUserInteraction || layout.sidebar === undefined) return

    // Dragged shut or back open, so the shortcut toggles from here.
    const collapsed = sidebarRef.current?.isCollapsed() ?? false
    if (collapsed !== hidden) setHidden(collapsed)
    if (collapsed) return

    const totalPixels =
      (sidebarElementRef.current?.getBoundingClientRect().width ?? 0) +
      (mainElementRef.current?.getBoundingClientRect().width ?? 0)

    if (totalPixels > 0) {
      setWidth(Math.round((layout.sidebar / 100) * totalPixels))
    }
  }

  const resetWidth = (event: MouseEvent) => {
    // Stop react-resizable-panels' document dblclick handler from snapping
    // back to defaultSize (initialWidth) instead of sidebarWidth.default.
    event.preventDefault()
    sidebarRef.current?.resize(sidebarWidth.default)
    setWidth(sidebarWidth.default)
  }

  return (
    <ResizablePanelGroup orientation="horizontal" onLayoutChanged={saveWidth}>
      <ResizablePanel
        id="sidebar"
        panelRef={sidebarRef}
        elementRef={sidebarElementRef}
        defaultSize={initialWidth}
        minSize={sidebarWidth.min}
        maxSize={sidebarWidth.max}
        groupResizeBehavior="preserve-pixel-size"
        collapsible
      >
        {sidebar}
      </ResizablePanel>
      <ResizableHandle
        aria-label="Resize sidebar"
        title="Drag to resize, double-click to reset"
        onDoubleClick={resetWidth}
      />
      <ResizablePanel id="main" elementRef={mainElementRef} className="min-w-0">
        {children}
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

import { useAtom } from "jotai"
import type { ReactNode } from "react"
import { usePanelRef } from "react-resizable-panels"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { sidebarWidth } from "./sidebarWidth"
import { sidebarWidthAtom } from "./sidebarWidthAtom"

type ResizableSidebarLayoutProps = {
  sidebar: ReactNode
  children: ReactNode
}

/**
 * A sidebar the person can drag to resize. Its width is remembered, kept in
 * pixels when the window resizes, and reset by double-clicking the handle.
 */
export function ResizableSidebarLayout({
  sidebar,
  children,
}: ResizableSidebarLayoutProps) {
  const [width, setWidth] = useAtom(sidebarWidthAtom)
  const sidebarRef = usePanelRef()

  // Saved once a resize finishes: re-rendering mid-drag would interrupt it.
  const saveWidth = () => {
    const size = sidebarRef.current?.getSize()
    if (size) setWidth(Math.round(size.inPixels))
  }

  return (
    <ResizablePanelGroup orientation="horizontal" onLayoutChanged={saveWidth}>
      <ResizablePanel
        id="sidebar"
        panelRef={sidebarRef}
        defaultSize={width}
        minSize={sidebarWidth.min}
        maxSize={sidebarWidth.max}
        groupResizeBehavior="preserve-pixel-size"
      >
        {sidebar}
      </ResizablePanel>
      <ResizableHandle
        aria-label="Resize sidebar"
        title="Drag to resize, double-click to reset"
        onDoubleClick={() => sidebarRef.current?.resize(sidebarWidth.default)}
      />
      <ResizablePanel id="main" className="min-w-0">
        {children}
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

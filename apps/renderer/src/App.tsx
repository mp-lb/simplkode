import {
  Sidebar,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DevBanner } from "./DevBanner"
import { getDesktop } from "./getDesktop"
import { ResizableSidebarLayout } from "./layout/ResizableSidebarLayout"

/** The window: a resizable sidebar of sessions beside the open session. */
export function App() {
  if (!getDesktop()) {
    return (
      <main className="flex h-svh items-center justify-center p-6">
        <p role="alert">Open Simplcode in the desktop app.</p>
      </main>
    )
  }

  return (
    <div className="flex h-svh flex-col">
      <TooltipProvider>
        <SidebarProvider className="min-h-0 flex-1">
          <ResizableSidebarLayout
            sidebar={
              <Sidebar collapsible="none" className="w-full border-r-0">
                <SidebarHeader className="px-4 py-3 text-sm font-medium">
                  Sessions
                </SidebarHeader>
              </Sidebar>
            }
          >
            <SidebarInset className="h-full min-h-0 min-w-0">
              <DevBanner />
              <main className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
                Sessions arrive with the T3 Code port.
              </main>
            </SidebarInset>
          </ResizableSidebarLayout>
        </SidebarProvider>
      </TooltipProvider>
    </div>
  )
}

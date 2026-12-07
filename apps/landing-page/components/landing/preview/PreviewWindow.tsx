import { PreviewChat } from "./PreviewChat"
import { PreviewSidebar } from "./PreviewSidebar"
import { PreviewToolbar } from "./PreviewToolbar"

export function PreviewWindow() {
  return (
    <div className="mx-auto flex h-[560px] max-w-[896px] flex-col border border-border bg-card shadow-2xl shadow-black/60 sm:h-[680px]">
      <PreviewToolbar />
      <div className="flex min-h-0 flex-1">
        <PreviewSidebar />
        <PreviewChat />
      </div>
    </div>
  )
}

import { PreviewTag } from "./PreviewTag"

export function PreviewChatHeader() {
  return (
    <div className="flex h-[43px] shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <span className="mr-1 truncate text-[14px] font-semibold">
          migrate to postgres
        </span>
        <PreviewTag repo>▢ api</PreviewTag>
        <PreviewTag># db</PreviewTag>
        <PreviewTag># plan</PreviewTag>
      </div>
      <span className="shrink-0 font-mono text-[10px] text-success">
        ● running 4m
      </span>
    </div>
  )
}

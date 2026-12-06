import type { ReactNode } from "react"

/** A quick chat's title bar, the same height as an agent session's. */
export function QuickChatHeader({
  title,
  actions,
}: {
  title: string
  actions?: ReactNode
}) {
  return (
    <header className="shrink-0 border-b">
      <div className="flex h-10 min-w-0 items-center gap-2 px-4">
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h1>
        {actions}
      </div>
    </header>
  )
}

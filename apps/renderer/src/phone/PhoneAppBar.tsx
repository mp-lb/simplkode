import type { ReactNode } from "react"

/** The phone page's top bar: controls at either end, the page's name between. */
export function PhoneAppBar({
  start,
  title,
  end,
}: {
  start?: ReactNode
  title: ReactNode
  end?: ReactNode
}) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
      {start}
      <div className="flex min-w-0 flex-1 items-center gap-2">{title}</div>
      {end}
    </header>
  )
}

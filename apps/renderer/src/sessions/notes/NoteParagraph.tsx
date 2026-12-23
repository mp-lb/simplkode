import {
  Check,
  Circle,
  CircleDot,
  Clock,
  CornerDownRight,
  Diamond,
  X,
} from "lucide-react"
import { Children, Fragment, isValidElement, type ReactNode } from "react"

const markers = {
  "✓": [
    Check,
    "Done",
    "text-green-600 dark:text-green-500",
    "text-foreground/75",
  ],
  "◉": [
    CircleDot,
    "Active",
    "text-unread",
    "font-semibold text-[color-mix(in_oklab,var(--unread)_55%,var(--foreground))]",
  ],
  "○": [Circle, "Outstanding", "text-muted-foreground", "text-foreground"],
  "◷": [
    Clock,
    "Waiting",
    "text-warning",
    "text-[color-mix(in_oklab,var(--warning)_40%,var(--foreground))]",
  ],
  "◇": [
    Diamond,
    "Decision",
    "text-warning",
    "text-[color-mix(in_oklab,var(--warning)_40%,var(--foreground))]",
  ],
  "↳": [
    CornerDownRight,
    "Detail",
    "text-muted-foreground",
    "text-foreground/75",
  ],
  "×": [X, "Discarded", "text-muted-foreground", "text-foreground/70"],
} as const

function renderStatus(line: ReactNode[]) {
  const [first, ...rest] = line
  if (typeof first !== "string") return null
  const match = first.match(/^\s*(\S)\s+/u)
  if (!match || !match[1] || !Object.hasOwn(markers, match[1])) return null
  const [Icon, label, color, tone] = markers[match[1] as keyof typeof markers]
  return (
    <span className={`flex items-start gap-2 ${tone}`}>
      <span className={`flex h-lh shrink-0 items-center ${color}`}>
        <Icon className="size-[1.05em]" strokeWidth={2.5} aria-hidden />
        <span className="sr-only">{label} </span>
      </span>
      <span className="min-w-0">
        {first.slice(match[0].length)}
        {rest}
      </span>
    </span>
  )
}

/** Split rendered Markdown at explicit breaks so soft wrapping keeps the icon gutter. */
export function NoteParagraph({ children }: { children?: ReactNode }) {
  let current: ReactNode[] = []
  const lines = [current]

  for (const child of Children.toArray(children)) {
    if (isValidElement(child) && child.type === "br") {
      current = []
      lines.push(current)
    } else if (child !== "\n") current.push(child)
  }

  const rows = lines.map(renderStatus)
  if (!rows.some(Boolean))
    return <p className="not-first:mt-[var(--notes-gap,0.25rem)]">{children}</p>
  return (
    <p className="flex flex-col gap-1 not-first:mt-[var(--notes-gap,0.25rem)]">
      {lines.map((line, index) => (
        <Fragment key={index}>{rows[index] ?? <span>{line}</span>}</Fragment>
      ))}
    </p>
  )
}

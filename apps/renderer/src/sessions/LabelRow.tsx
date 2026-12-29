import type { ReactElement } from "react"
import { cn } from "@/lib/utils"
import { Tags } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useFitRowLabels } from "./sidebar/useFitRowLabels"

export type LabelItem = {
  type: "device" | "kind" | "repo" | "tag" | "lock"
  id: string
  /** Measure the same chip without mounting a second set of interactive controls. */
  face: ReactElement
  action?: (face: ReactElement) => ReactElement
}

function renderItem(item: LabelItem) {
  return item.action ? item.action(item.face) : item.face
}

function labelKey(item: LabelItem) {
  return `${item.type}:${item.id}`
}

/** A single ordered line. Every item competes for the same space and counts toward +N. */
export function LabelRow({
  items,
  variant,
}: {
  items: readonly LabelItem[]
  variant: "sidebar" | "header"
}) {
  const { containerRef, measurementRef, shown } = useFitRowLabels(
    items.length,
    JSON.stringify(items.map(labelKey))
  )

  const hidden = items.slice(shown)
  const header = variant === "header"
  const line = cn("flex items-center", header ? "gap-1" : "gap-2")

  return (
    <span
      className={cn(
        "relative flex min-w-0 whitespace-nowrap",
        header ? "min-w-10 flex-1 text-xs" : "text-[13px] text-muted-foreground"
      )}
    >
      <span
        ref={containerRef}
        className={cn(line, "min-w-0 flex-1 overflow-hidden")}
      >
        {items.slice(0, shown).map((item) => (
          <span key={labelKey(item)} className="flex shrink-0">
            {renderItem(item)}
          </span>
        ))}
        {hidden.length > 0 &&
          (header ? (
            <SessionLabelsButton items={hidden} overflow />
          ) : (
            <span
              aria-label={`${hidden.length} more`}
              className="shrink-0 text-muted-foreground/70"
            >
              +{hidden.length}
            </span>
          ))}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-0 overflow-hidden"
      >
        <span ref={measurementRef} className={cn(line, "w-max")}>
          {items.map((item) => (
            <span key={labelKey(item)} className="flex shrink-0">
              {item.face}
            </span>
          ))}
          {items.map((_, index) => (
            <span
              key={index}
              className={header ? "px-1 font-medium" : undefined}
            >
              +{index + 1}
            </span>
          ))}
        </span>
      </span>
    </span>
  )
}

/** All labels on a phone, or just the ones behind +N on a wider header. */
export function SessionLabelsButton({
  items,
  overflow = false,
}: {
  items: readonly LabelItem[]
  overflow?: boolean
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          overflow ? (
            <button
              type="button"
              aria-label={`${items.length} more`}
              className="shrink-0 rounded px-1 font-medium text-muted-foreground hover:bg-accent"
            />
          ) : (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Session labels"
            />
          )
        }
      >
        {overflow ? `+${items.length}` : <Tags />}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[var(--available-height)] w-72 max-w-[95vw] overflow-auto"
      >
        <ul aria-label="Labels" className="flex flex-wrap items-center gap-1">
          {items.map((item) => (
            <li key={labelKey(item)} className="flex">
              {renderItem(item)}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

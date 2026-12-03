import { Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A new chat's label, edited in place as its heading. Greyed while it's
 * the organizer's suggestion, which may still change; typing makes it the
 * user's. A sparkle pulses while the organizer is catching up.
 */
export function DraftLabelField({
  label,
  suggested,
  organizing,
  onChange,
}: {
  label: string | null
  suggested: boolean
  organizing: boolean
  onChange: (label: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <input
        aria-label="Label"
        placeholder="Name this agent"
        value={label ?? ""}
        className={cn(
          "min-w-0 flex-1 bg-transparent text-lg font-medium outline-none placeholder:text-muted-foreground/60",
          suggested && "text-muted-foreground"
        )}
        onChange={(event) => onChange(event.target.value)}
      />
      {organizing ? (
        <Sparkles
          aria-label="Organizing"
          className="size-4 shrink-0 animate-pulse text-muted-foreground"
        />
      ) : null}
    </div>
  )
}

import type { Ref } from "react"
import { cn } from "@/lib/utils"

/**
 * A new chat's label, edited in place as its heading. Greyed while it's
 * the organizer's suggestion, which may still change; typing makes it the
 * user's. While
 * `missing` (kicking off without one), its placeholder asks for it. It
 * names an agent, or a quick chat (a "chat"). An agent's placeholder reads
 * "Untitled agent", since preparation names it; a quick chat isn't
 * prepared, so its placeholder asks for a name. Enter submits, as it
 * would in the message box.
 */
export function DraftLabelField({
  label,
  suggested,
  missing,
  noun,
  inputRef,
  onChange,
  onSubmit,
}: {
  label: string | null
  suggested: boolean
  missing: boolean
  noun: "agent" | "chat"
  inputRef?: Ref<HTMLInputElement> | undefined
  onChange: (label: string) => void
  onSubmit: () => void
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <input
        ref={inputRef}
        aria-label="Label"
        aria-invalid={missing}
        placeholder={
          missing
            ? `Give this ${noun} a label`
            : noun === "agent"
              ? "Untitled agent"
              : "Name this chat"
        }
        value={label ?? ""}
        className={cn(
          "min-w-0 flex-1 bg-transparent text-lg font-medium outline-none placeholder:text-muted-foreground/60",
          suggested && "text-muted-foreground",
          missing && "placeholder:text-destructive"
        )}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return
          event.preventDefault()
          onSubmit()
        }}
      />
    </div>
  )
}

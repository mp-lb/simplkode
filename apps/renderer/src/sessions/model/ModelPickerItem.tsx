import { cn } from "@/lib/utils"
import type { ModelOption } from "./ModelOption"
import { ProviderIcon } from "./ProviderIcon"

/** A row in the model picker: provider logo, model name and where it runs. */
export function ModelPickerItem({
  option,
  active,
  selected,
  onActivate,
  onSelect,
}: {
  option: ModelOption<unknown>
  active: boolean
  selected: boolean
  onActivate: () => void
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      ref={(node) => {
        if (active) node?.scrollIntoView({ block: "nearest" })
      }}
      className={cn(
        "flex w-full items-start gap-3 px-2 py-2 text-left outline-none",
        active && "bg-accent text-accent-foreground"
      )}
      onPointerMove={onActivate}
      onClick={onSelect}
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center bg-background text-foreground ring-1 ring-border">
        <ProviderIcon providerId={option.providerId} className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-sm font-medium",
            selected && "underline"
          )}
        >
          {option.title}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {option.description}
        </span>
      </span>
    </button>
  )
}

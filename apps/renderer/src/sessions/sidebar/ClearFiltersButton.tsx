import type { Ref } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useShortcutLabel } from "../../shortcuts/useShortcutLabel"

export function ClearFiltersButton({
  ref,
  onClear,
}: {
  ref?: Ref<HTMLButtonElement>
  onClear: () => void
}) {
  const keys = useShortcutLabel("clearFilters")

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            ref={ref}
            size="icon-xs"
            variant="ghost"
            className="shrink-0 text-muted-foreground"
            aria-label="Clear filters"
            onClick={onClear}
          />
        }
      >
        <X />
      </TooltipTrigger>
      <TooltipContent>Clear filters{keys && ` (${keys})`}</TooltipContent>
    </Tooltip>
  )
}

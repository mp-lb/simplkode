import { Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Clears a repo form field's override, so it takes the repo file's value again. */
export function ResetOverrideButton({
  field,
  onReset,
}: {
  /** The field's label, for screen readers. */
  field: string
  onReset: () => void
}) {
  return (
    <Button
      type="button"
      variant="link"
      size="xs"
      className="h-auto px-0"
      aria-label={`Use the repo file's ${field.toLowerCase()}`}
      onClick={onReset}
    >
      <Undo2 />
      Use repo file
    </Button>
  )
}

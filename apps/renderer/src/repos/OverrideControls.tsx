import { PencilLine, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { RepoFieldMode } from "./repoFieldMode"

/**
 * Beside a repo form field's label: **Override** while it shows its config
 * file's value, **Reset** while it overrides it, nothing for a plain field.
 */
export function OverrideControls({
  mode,
  field,
  onOverride,
  onReset,
}: {
  mode: RepoFieldMode
  /** The field's label, for screen readers. */
  field: string
  onOverride: () => void
  onReset: () => void
}) {
  if (mode === "own") return null
  const name = field.toLowerCase()

  return mode === "inherited" ? (
    <Button
      type="button"
      variant="link"
      size="xs"
      className="h-auto px-0"
      aria-label={`Override the config file's ${name}`}
      onClick={onOverride}
    >
      <PencilLine />
      Override
    </Button>
  ) : (
    <Button
      type="button"
      variant="link"
      size="xs"
      className="h-auto px-0"
      aria-label={`Reset ${name} to the config file's`}
      onClick={onReset}
    >
      <Undo2 />
      Reset to config.yaml
    </Button>
  )
}

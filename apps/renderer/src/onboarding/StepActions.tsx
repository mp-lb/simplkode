import { Button } from "@/components/ui/button"

/** A step's way on: Continue, and optionally a way to skip it for now. */
export function StepActions({
  onContinue,
  canContinue = true,
  onSkip,
}: {
  onContinue: () => void
  canContinue?: boolean
  onSkip?: (() => void) | undefined
}) {
  return (
    <div className="flex gap-2">
      <Button disabled={!canContinue} onClick={onContinue}>
        Continue
      </Button>
      {onSkip ? (
        <Button variant="ghost" onClick={onSkip}>
          Skip for now
        </Button>
      ) : null}
    </div>
  )
}

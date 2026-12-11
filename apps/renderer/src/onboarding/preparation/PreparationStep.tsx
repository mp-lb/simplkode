import { OrganizerSettings } from "../../organizer/OrganizerSettings"
import { StepActions } from "../StepActions"

/** Preparation's instructions, as in Settings, saved as they're typed. */
export function PreparationStep({ onDone }: { onDone: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <OrganizerSettings />
      <StepActions onContinue={onDone} />
    </div>
  )
}

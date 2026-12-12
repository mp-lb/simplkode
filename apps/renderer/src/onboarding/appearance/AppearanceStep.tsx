import { AppearanceSettings } from "../../settings/AppearanceSettings"
import { StepActions } from "../StepActions"

/** How the app looks, as in Settings, saved as it's picked. */
export function AppearanceStep({ onDone }: { onDone: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <AppearanceSettings />
      <StepActions onContinue={onDone} />
    </div>
  )
}

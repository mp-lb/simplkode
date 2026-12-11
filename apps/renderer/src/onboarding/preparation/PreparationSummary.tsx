import { DEFAULT_ORGANIZER_INSTRUCTIONS } from "@mp-lb/simplkode-app"
import { useAppSettings } from "../../appSettings/useAppSettings"

/** Whether preparation's instructions are the default or the user's own. */
export function PreparationSummary() {
  const instructions = useAppSettings()?.organizerInstructions
  return instructions === undefined ||
    instructions === DEFAULT_ORGANIZER_INSTRUCTIONS
    ? "Default"
    : "Custom"
}

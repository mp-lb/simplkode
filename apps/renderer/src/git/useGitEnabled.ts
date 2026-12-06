import { useAppSettings } from "../appSettings/useAppSettings"

/** Whether the Git integration is on (it is unless turned off); false until settings arrive. */
export function useGitEnabled(): boolean {
  return useAppSettings()?.integrations.git === true
}

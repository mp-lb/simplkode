import { remoteAvailable, useRemoteState } from "../remote/useRemoteState"
import { settingsSections } from "./settingsSections"

/** The settings sections to show: Remote control only once it's set up. */
export function useSettingsSections() {
  const remote = remoteAvailable(useRemoteState())

  return settingsSections.filter((section) => section.id !== "remote" || remote)
}

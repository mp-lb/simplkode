import { useAppSettings } from "../../appSettings/useAppSettings"

/** The default repos folder. */
export function ReposFolderSummary() {
  return useAppSettings()?.reposFolder ?? null
}

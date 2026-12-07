import type { ZapperRepoOverview } from "@mp-lb/simplkode-app"

/** Counts and status text for a repo's Zapper services. */
export function zapSummary(overview: ZapperRepoOverview) {
  let runningCount = 0
  let pendingCount = 0
  let nativeCount = 0
  let dockerCount = 0

  for (const service of overview.services) {
    if (service.status === "up") {
      runningCount += 1
      if (service.type === "native") nativeCount += 1
      else dockerCount += 1
    } else if (service.status === "pending") {
      pendingCount += 1
    }
  }

  const parts = [
    nativeCount > 0 ? `${nativeCount} native` : "",
    dockerCount > 0 ? `${dockerCount} docker` : "",
  ].filter(Boolean)

  return {
    runningCount,
    pendingCount,
    active: runningCount > 0 || pendingCount > 0,
    label:
      runningCount > 0
        ? parts.join(" · ")
        : pendingCount > 0
          ? `${pendingCount} starting`
          : "Not running",
  }
}

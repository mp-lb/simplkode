// simplkode's copy of T3 Code's formatDuration (packages/shared/src/
// orchestrationTimingCopy.ts), which the renderer can't import. Same output.
export function formatDuration(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs < 0) return "0ms"
  if (durationMs < 1_000) return `${Math.max(1, Math.round(durationMs))}ms`
  if (durationMs < 10_000) return `${Math.round(durationMs / 100) / 10}s`
  const totalSeconds = Math.round(durationMs / 1_000)
  // Choose the unit after rounding so 59.5 seconds never renders as "60s".
  if (totalSeconds < 60) return `${totalSeconds}s`
  const hours = Math.floor(totalSeconds / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const seconds = totalSeconds % 60
  if (hours === 0) return `${minutes}m ${seconds}s`
  if (minutes > 0) return `${hours}h ${minutes}m ${seconds}s`
  return seconds > 0 ? `${hours}h ${seconds}s` : `${hours}h`
}

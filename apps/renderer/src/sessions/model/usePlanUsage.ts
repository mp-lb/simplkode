import type { Provider } from "@mp-lb/simplkode-sessions"
import { useNow } from "../sidebar/useNow"

/** Drop expired readings until the provider reports its new allowance. */
export const usePlanUsage = (provider: Provider | undefined, model: string) => {
  const usage = provider?.planUsage

  const limits =
    usage?.windows.filter(
      (limit) => !limit.models || limit.models.includes(model)
    ) ?? []

  const now = useNow((at) => {
    const resets = limits
      .map((limit) => Date.parse(limit.resetsAt ?? ""))
      .filter((time) => time > at)

    return resets.length ? Math.min(...resets) : null
  })

  const active = limits.filter(
    (limit) => !limit.resetsAt || Date.parse(limit.resetsAt) > now
  )

  if (!usage || !active.length) return null

  const plan = active.filter((limit) => !limit.extraSpend)

  const remaining = Math.min(
    ...(plan.length ? plan : active).map((limit) => limit.remaining)
  )

  return { usage, active, remaining }
}
